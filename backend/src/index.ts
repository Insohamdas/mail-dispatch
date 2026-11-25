import express from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import passport from 'passport';
import { env } from './config/env';
import { prisma } from './config/prisma';
import { redisClient } from './config/redis';
import { elasticsearchClient } from './config/elasticsearch';
import { apiRouter } from './api/routes';
import { requireAuth, requireQueueOperator } from './auth/authMiddleware';
import { errorHandler } from './api/errorHandler';
import { bullBoardRouter } from './queue/bullBoard';
import { ensureEmailsIndex } from './search/searchService';

const app = express();

app.set('trust proxy', 1);
app.use(
  cors({
    origin: [env.FRONTEND_URL, 'http://localhost:3000'],
    credentials: true,
  })
);
app.use(express.json({ limit: '10mb' }));
app.use(cookieParser());
app.use(passport.initialize());

app.get('/health', async (_req, res) => {
  let pgOk = false;
  let redisOk = false;
  let esOk = false;

  try {
    await prisma.$queryRaw`SELECT 1`;
    pgOk = true;
  } catch {}

  try {
    const pong = await redisClient.ping();
    redisOk = pong === 'PONG';
  } catch {}

  const searchEnabled = env.ELASTICSEARCH_ENABLED === 'true';
  if (searchEnabled) {
    try {
      const esPing = await elasticsearchClient.ping();
      esOk = esPing === true;
    } catch {}
  }

  const isHealthy = pgOk && redisOk && (!searchEnabled || esOk);
  return res.status(isHealthy ? 200 : 503).json({
    status: isHealthy ? 'ok' : 'degraded',
    services: {
      postgres: pgOk ? 'healthy' : 'unhealthy',
      redis: redisOk ? 'healthy' : 'unhealthy',
      elasticsearch: !searchEnabled ? 'disabled' : esOk ? 'healthy' : 'unhealthy',
    },
    timestamp: new Date().toISOString(),
  });
});

app.use('/admin/queues', requireAuth, requireQueueOperator, bullBoardRouter);
app.use('/api', apiRouter);
app.use(errorHandler);

const isDirectRun =
  Boolean(process.argv[1] && (process.argv[1].endsWith('index.ts') || process.argv[1].endsWith('index.js'))) ||
  process.env.NODE_ENV === 'production';

if (isDirectRun && process.env.NODE_ENV !== 'test') {
  app.listen(env.PORT, async () => {
    console.log(`Server listening on port ${env.PORT}`);

    try {
      await ensureEmailsIndex();
    } catch (err: any) {
      console.warn(`Could not verify search index: ${err.message}`);
    }
  });
}

export default app;
