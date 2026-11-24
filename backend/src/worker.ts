import { env } from './config/env';
import { emailWorker } from './queue/emailWorker';
import { emailQueue } from './queue/emailQueue';
import { reconcileOnBoot } from './queue/bootReconciler';
import { closeAllTransporters } from './mail/smtpPool';
import { redisClient } from './config/redis';
import { prisma } from './config/prisma';

async function main() {
  console.log(`Starting BullMQ worker (queue: 'email-send', concurrency: ${env.WORKER_CONCURRENCY})`);

  let isShuttingDown = false;
  async function gracefulShutdown(signal: string) {
    if (isShuttingDown) return;
    isShuttingDown = true;
    console.log(`Received ${signal}, shutting down worker...`);

    try {
      await emailWorker.close();
      await emailQueue.close();
      closeAllTransporters();
      redisClient.disconnect();
      await prisma.$disconnect();
      process.exit(0);
    } catch (err) {
      console.error('Error during shutdown:', err);
      process.exit(1);
    }
  }

  process.on('SIGINT', () => gracefulShutdown('SIGINT'));
  process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
  emailWorker.on('error', (err) => console.error('Queue worker error:', err));

  const report = await reconcileOnBoot();
  console.log('Worker reconciliation:', report);
  if (!isShuttingDown) await emailWorker.run();
}

main().catch((err) => {
  console.error('Fatal worker startup error:', err);
  process.exit(1);
});
