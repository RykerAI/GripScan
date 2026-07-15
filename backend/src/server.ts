import dotenv from 'dotenv';
dotenv.config();

import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import compression from 'compression';
import rateLimit from 'express-rate-limit';

import authRoutes from './routes/auth';
import scanRoutes from './routes/scans';
import productionRoutes from './routes/productions';
import equipmentRoutes from './routes/equipment';
import truckRoutes from './routes/trucks';
import reportRoutes from './routes/reports';
import liveScanRoutes from './routes/live-scan';

const app = express();
const PORT = parseInt(process.env.PORT || '3001');

// Vercel (and any reverse proxy) sets X-Forwarded-For. Express must trust the
// first proxy hop or express-rate-limit rejects every request with a
// ValidationError, and req.ip would be the proxy rather than the client.
app.set('trust proxy', 1);

app.use(helmet());
app.use(compression());
app.use(
  cors({
    origin: process.env.CORS_ORIGIN || 'http://localhost:5173',
    credentials: true,
  })
);
app.use(express.json({ limit: '10mb' }));

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  message: { error: 'Too many attempts. Try again later.' },
  standardHeaders: true,
  legacyHeaders: false,
});

const apiLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 100,
  standardHeaders: true,
  legacyHeaders: false,
});

const uploadLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 10,
  message: { error: 'Too many scan requests. Please wait.' },
});

app.use('/api/auth', authLimiter, authRoutes);
app.use('/api/scans', apiLimiter, scanRoutes);
app.use('/api/scans', uploadLimiter);
app.use('/api/productions', apiLimiter, productionRoutes);
app.use('/api/equipment', apiLimiter, equipmentRoutes);
app.use('/api/trucks', apiLimiter, truckRoutes);
app.use('/api/reports', apiLimiter, reportRoutes);
app.use('/api/live-scan', apiLimiter, liveScanRoutes);

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

app.use((_req, res) => {
  res.status(404).json({ error: 'Not found' });
});

app.use((err: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error('Unhandled error:', err.message);
  res.status(500).json({ error: 'Internal server error' });
});

// On Vercel the Express app is exported and invoked as a serverless function,
// so we must not bind a port. Locally (and any non-Vercel host) we listen.
if (!process.env.VERCEL) {
  app.listen(PORT, () => {
    console.log(`Grip Inventory API running on port ${PORT}`);
    console.log(`Environment: ${process.env.NODE_ENV || 'development'}`);
  });
}

export default app;
