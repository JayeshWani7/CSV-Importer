import dotenv from 'dotenv';
import path from 'path';

// Load env variables safely in different runtimes
if (typeof process !== 'undefined' && process.cwd) {
  try {
    dotenv.config({ path: path.resolve(process.cwd(), '.env') });
    dotenv.config({ path: path.resolve(process.cwd(), 'api/.env') });
  } catch (e) {
    // Ignore error in serverless environments where file system is read-only
  }
}

export const env = {
  PORT: parseInt(process.env.PORT || '4000', 10),
  CORS_ORIGIN: process.env.CORS_ORIGIN || 'http://localhost:3000',
  GEMINI_API_KEY: process.env.GEMINI_API_KEY || '',
  ANTHROPIC_API_KEY: process.env.ANTHROPIC_API_KEY || '',
  OPENAI_API_KEY: process.env.OPENAI_API_KEY || '',
  BATCH_SIZE: parseInt(process.env.BATCH_SIZE || '25', 10),
  AI_PROVIDER: process.env.AI_PROVIDER || 'mock',
};
