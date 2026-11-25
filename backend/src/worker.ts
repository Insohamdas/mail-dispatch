import { env } from './config/env';
import { emailWorker } from './queue/emailWorker';
import { emailQueue } from './queue/emailQueue';
import { checkInterruptedClaims, lastRecoveryKey, reconcileOnBoot } from './queue/bootReconciler';
import { closeAllTransporters } from './mail/smtpPool';
import { redisClient } from './config/redis';
import { prisma } from './config/prisma';

async function main() {
  console.log(`Starting BullMQ worker (queue: 'email-send', concurrency: ${env.WORKER_CONCURRENCY})`);

  let followUp: NodeJS.Timeout | undefined;
  let isShuttingDown = false;
  async function gracefulShutdown(signal: string) {
    if (isShuttingDown) return;
    isShuttingDown = true;
    clearTimeout(followUp);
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

  const startedAt = new Date();
  const staleMs = Number(process.env.RECONCILE_STALE_MS ?? 120000);
  if (!Number.isSafeInteger(staleMs) || staleMs < 1) throw new Error('Invalid RECONCILE_STALE_MS');
  const report = await reconcileOnBoot(startedAt, staleMs);
  const record = () => redisClient.set(lastRecoveryKey, JSON.stringify({ ...report, checkedAt: new Date() }))
    .catch(() => console.warn('Could not record worker recovery diagnostics'));
  const scheduleFollowUp = () => {
    if (isShuttingDown || !report.needsFollowUp) return;
    followUp = setTimeout(async () => {
      try {
        const result = await checkInterruptedClaims(startedAt, staleMs);
        report.interruptedMarkedFailed += result.interruptedMarkedFailed;
        report.needsFollowUp = result.needsFollowUp;
        await record();
      } catch (error) {
        console.error('Interrupted delivery check failed:', error);
      }
      scheduleFollowUp();
    }, Math.min(staleMs, 30000));
    followUp.unref();
  };
  console.log('Worker reconciliation:', report);
  await record();
  scheduleFollowUp();
  if (!isShuttingDown) await emailWorker.run();
}

main().catch((err) => {
  console.error('Fatal worker startup error:', err);
  process.exit(1);
});
