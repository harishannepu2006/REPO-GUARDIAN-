import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import { repoRoutes } from './routes/repos';
import { scanRoutes } from './routes/scans';
import { webhookRoutes } from './routes/webhooks';
import { logger } from './utils/logger';

const app = express();
const PORT = process.env.PORT || 4000;

// ─── Middleware ──────────────────────────────────────────────
app.use(helmet());
app.use(cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:3000',
  credentials: true,
}));
app.use(morgan('combined'));

// Raw body needed for webhook signature verification
app.use('/webhooks/github', express.raw({ type: 'application/json' }));
app.use(express.json());

// ─── Health Check ───────────────────────────────────────────
app.get('/health', (_req, res) => {
  res.json({
    status: 'healthy',
    service: 'repo-guardian-api',
    timestamp: new Date().toISOString(),
  });
});

// ─── Routes ─────────────────────────────────────────────────
app.use('/repos', repoRoutes);
app.use('/scans', scanRoutes);
app.use('/webhooks', webhookRoutes);

// ─── Global Error Handler ───────────────────────────────────
app.use((err: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  logger.error('Unhandled error:', err);
  res.status(500).json({ error: 'Internal server error' });
});

// ─── Start Server ───────────────────────────────────────────
app.listen(PORT, () => {
  logger.info(`🛡️  REPO-GUARDIAN API running on port ${PORT}`);
});

export default app;
