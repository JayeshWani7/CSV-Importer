import { NextRequest, NextResponse } from 'next/server';
import { env } from '../../../api/src/config/env';

export async function GET(req: NextRequest) {
  return NextResponse.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    provider: env.AI_PROVIDER,
    runtime: 'nextjs-serverless',
  });
}
