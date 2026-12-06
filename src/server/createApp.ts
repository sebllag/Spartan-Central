import express from 'express';
import type { DatabaseSync } from 'node:sqlite';
import { getDb } from './db';
import { attachAuth, requireCsrfProtection } from './middleware/auth';
import { createAuthRouter } from './routes/authRoutes';
import { createCommunityRouter } from './routes/communityRoutes';
import { createMarketplaceRouter } from './routes/marketplaceRoutes';
import { createProjectRouter } from './routes/projectRoutes';
import { seedDatabase } from './seed';

export function createApiApp(options?: { db?: DatabaseSync; seed?: boolean }) {
  const db = options?.db ?? getDb();
  if (options?.seed !== false) {
    seedDatabase(db);
  }

  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '15mb' }));
  app.use(express.urlencoded({ extended: true }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'Spartan Central API' });
  });

  app.use('/api', attachAuth(db));
  app.use('/api', requireCsrfProtection);
  app.use('/api/auth', createAuthRouter(db));
  app.use('/api', createMarketplaceRouter(db));
  app.use('/api', createProjectRouter(db));
  app.use('/api', createCommunityRouter(db));

  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found' });
  });

  return { app, db };
}
