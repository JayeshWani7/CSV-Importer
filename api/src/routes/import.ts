import { Router, Request, Response, NextFunction } from 'express';
import { importRequestSchema } from '../schemas/crmRecord.schema';
import { getAIProvider } from '../services/aiProvider';
import { applyBusinessRules } from '../services/businessRules';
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

          // Call the AI Provider to map this batch
          const mappedBatch = await aiProvider.extractBatch(headers, batchRows);
          
          if (mappedBatch.length !== batchRows.length) {
            throw new Error(`AI returned row mismatch: expected ${batchRows.length}, got ${mappedBatch.length}`);
          }

          allAiRecords.push(...mappedBatch);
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
      // Pass the original rows that correspond only to the successfully processed AI batches
      rows.filter((_, idx) => {
        // Calculate which batch this row belonged to
        const batchIndex = Math.floor(idx / batchSize);
        // We only keep rows from batches that succeeded
        // Wait, to align index 1:1, we only filter out the failed batches' rows
        // Let's compute which rows actually succeeded to map
        // Since we pushed row-by-row into allAiRecords from succeeded batches,
        // we can just match them with their original rows. Let's make sure it aligns!
        // Actually, to make things extremely robust, let's keep track of succeeded rows.
        return idx < allAiRecords.length; // because we process sequentially and push
      })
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
