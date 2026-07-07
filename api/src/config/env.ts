import dotenv from 'dotenv';
import path from 'path';

// Load env variables from .env file
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

export const env = {
  PORT: parseInt(process.env.PORT || '4000', 10),
  CORS_ORIGIN: process.env.CORS_ORIGIN || 'http://localhost:3000',
  GEMINI_API_KEY: process.env.GEMINI_API_KEY || '',
  ANTHROPIC_API_KEY: process.env.ANTHROPIC_API_KEY || '',
  OPENAI_API_KEY: process.env.OPENAI_API_KEY || '',
  BATCH_SIZE: parseInt(process.env.BATCH_SIZE || '25', 10),
  AI_PROVIDER: process.env.AI_PROVIDER || 'mock',
};
