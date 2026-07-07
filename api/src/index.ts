import express, { Request, Response, NextFunction } from 'express';
import cors from 'cors';
import importRouter from './routes/import';
import { env } from './config/env';

const app = express();

// Set up CORS
app.use(
  cors({
    origin: [env.CORS_ORIGIN, 'http://localhost:3000', 'http://127.0.0.1:3000'],
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    credentials: true,
  })
);

// High payload limits for large CSV files
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ limit: '50mb', extended: true }));

// Health check endpoint
app.get('/api/health', (req: Request, res: Response) => {
  res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    provider: env.AI_PROVIDER,
  });
});

// Import route
app.use('/api/import', importRouter);

// Centralized error handling middleware
app.use((err: any, req: Request, res: Response, next: NextFunction) => {
  console.error('Unhandled Application Error:', err);
  res.status(err.status || 500).json({
    error: err.message || 'Internal Server Error',
    details: process.env.NODE_ENV === 'development' ? err.stack : undefined,
  });
});

// Start the Express server
app.listen(env.PORT, () => {
  console.log(`==================================================`);
  console.log(`🚀 GrowEasy CRM Importer Backend Server is Running`);
  console.log(`📡 Port: ${env.PORT}`);
  console.log(`🤖 AI Provider: ${env.AI_PROVIDER}`);
  console.log(`🌐 CORS Allowed Origin: ${env.CORS_ORIGIN}`);
  console.log(`==================================================`);
});

export default app;
