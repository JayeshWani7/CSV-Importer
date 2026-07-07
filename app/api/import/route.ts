import { NextRequest, NextResponse } from 'next/server';
import { importRequestSchema } from '../../../api/src/schemas/crmRecord.schema';
import { getAIProvider } from '../../../api/src/services/aiProvider';
import { applyBusinessRules, sanitizeRowsForAi } from '../../../api/src/services/businessRules';
import { chunkArray } from '../../../api/src/services/batching';
import { env } from '../../../api/src/config/env';

const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();

    // 1. Validate payload
    const parseResult = importRequestSchema.safeParse(body);
    if (!parseResult.success) {
      return NextResponse.json(
        { error: 'Invalid request body', details: parseResult.error.errors },
        { status: 400 }
      );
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
            await delay(1000 * Math.pow(2, attempts)); // Exponential backoff
          }
          attempts++;

          // Sanitize rows in this batch before passing to the AI
          const sanitizedBatchRows = sanitizeRowsForAi(headers, batchRows);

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
            failedBatches++;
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

    // 2. Apply business rules post-AI
    const { imported, skipped: skippedFromRules } = applyBusinessRules(
      allAiRecords,
      succeededOriginalRows,
      headers
    );

    const allSkipped = [...skippedFromRules, ...skippedFromFailedBatches];

    return NextResponse.json({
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
    console.error('Next.js API Handler Error:', error);
    return NextResponse.json(
      { error: error.message || 'Internal Server Error' },
      { status: 500 }
    );
  }
}
