import { Router, Request, Response, NextFunction } from 'express';
import { importRequestSchema } from '../schemas/crmRecord.schema';
import { getAIProvider } from '../services/aiProvider';
import { applyBusinessRules, sanitizeRowsForAi } from '../services/businessRules';
import { chunkArray } from '../services/batching';
import { env } from '../config/env';

const router = Router();

// Helper delay function for retries
const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

router.post('/', async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    // 1. Validate payload shape
    const parseResult = importRequestSchema.safeParse(req.body);
    if (!parseResult.success) {
      res.status(400).json({
        error: 'Invalid request body',
        details: parseResult.error.errors,
      });
      return;
    }

    const { headers, rows } = parseResult.data;
    const batchSize = env.BATCH_SIZE;
    const rowBatches = chunkArray(rows, batchSize);
    const totalBatches = rowBatches.length;

    let succeededBatches = 0;
    let failedBatches = 0;
    let retriedBatches = 0;

    const allAiRecords: any[] = [];
    const succeededOriginalRows: Record<string, any>[] = [];
    const skippedFromFailedBatches: { originalRow: any; reason: string }[] = [];

    const aiProvider = getAIProvider();

    // Process each batch
    for (let i = 0; i < rowBatches.length; i++) {
      const batchRows = rowBatches[i];
      let attempts = 0;
      const maxRetries = 3;
      let batchSuccess = false;

      while (attempts < maxRetries && !batchSuccess) {
        try {
          if (attempts > 0) {
            retriedBatches++;
            await delay(1000 * Math.pow(2, attempts)); // Exponential backoff: 2s, 4s...
          }
          attempts++;

          // Sanitize rows in the batch so AI doesn't see owner/date columns
          const sanitizedBatchRows = sanitizeRowsForAi(headers, batchRows);

          // Call the AI Provider to map this batch
          const mappedBatch = await aiProvider.extractBatch(headers, sanitizedBatchRows);
          
          if (mappedBatch.length !== batchRows.length) {
            throw new Error(`AI returned row mismatch: expected ${batchRows.length}, got ${mappedBatch.length}`);
          }

          allAiRecords.push(...mappedBatch);
          succeededOriginalRows.push(...batchRows);
          batchSuccess = true;
          succeededBatches++;
        } catch (err: any) {
          console.error(`Error processing batch ${i + 1} (Attempt ${attempts}/${maxRetries}):`, err.message);
          
          if (attempts >= maxRetries) {
            // Failed after all retries. Isolate the failure!
            failedBatches++;
            console.error(`Batch ${i + 1} failed permanently. Skipping all rows in this batch.`);
            
            // Mark all rows in this failed batch as skipped
            batchRows.forEach((row) => {
              skippedFromFailedBatches.push({
                originalRow: row,
                reason: `AI service error: ${err.message || 'Unknown processing error'}`,
              });
            });
          }
        }
      }
    }

    // 2. Apply deterministic business rules post-AI
    const { imported, skipped: skippedFromRules } = applyBusinessRules(
      allAiRecords,
      succeededOriginalRows,
      headers
    );

    // Merge the skipped records from business rules and failed batches
    const allSkipped = [...skippedFromRules, ...skippedFromFailedBatches];

    res.json({
      imported,
      skipped: allSkipped,
      totalImported: imported.length,
      totalSkipped: allSkipped.length,
      batches: {
        total: totalBatches,
        succeeded: succeededBatches,
        failed: failedBatches,
        retried: retriedBatches,
      },
    });
  } catch (error: any) {
    next(error);
  }
});

export default router;
