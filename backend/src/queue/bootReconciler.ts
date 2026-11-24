import { prisma } from '../config/prisma';
import { emailQueue, enqueueEmailJobs } from './emailQueue';

export interface ReconcilerReport {
  interruptedMarkedFailed: number;
  recoveredScheduled: number;
}

export async function reconcileOnBoot(): Promise<ReconcilerReport> {
  const staleMs = Number(process.env.RECONCILE_STALE_MS || 2 * 60 * 1000);
  const interruptedResult = await prisma.email.updateMany({
    where: {
      status: 'SENDING',
      OR: [
        {
          processingStartedAt: {
            lt: new Date(Date.now() - staleMs),
          },
        },
        {
          processingStartedAt: null,
        },
      ],
    },
    data: {
      status: 'FAILED',
      errorMessage: 'Delivery outcome unknown after worker restart. Check the provider before retrying.',
    },
  });

  const interruptedMarkedFailed = interruptedResult.count;

  let recoveredScheduled = 0;
  let cursor: string | undefined;

  while (true) {
    const pendingEmails = await prisma.email.findMany({
      where: { status: { in: ['SCHEDULED', 'RATE_LIMITED'] }, ...(cursor ? { id: { gt: cursor } } : {}) },
      select: { id: true, scheduledAt: true },
      orderBy: { id: 'asc' },
      take: 500,
    });

    if (pendingEmails.length === 0) break;
    const jobs = await Promise.all(pendingEmails.map(({ id }) => emailQueue.getJob(`email:${id}`)));
    const missing = pendingEmails.filter((_, index) => !jobs[index]);
    await Promise.all(jobs.map(async (job) => {
      if (!job) return;
      const state = await job.getState();
      if (state === 'failed' || state === 'completed') {
        await job.retry(state, { resetAttemptsMade: true, resetAttemptsStarted: true }).catch(async (error) => {
          if (await job.getState() === state) throw error;
        });
        recoveredScheduled++;
      }
    }));
    await enqueueEmailJobs(missing);
    recoveredScheduled += missing.length;
    cursor = pendingEmails.at(-1)?.id;
  }

  return { interruptedMarkedFailed, recoveredScheduled };
}

export const bootReconciler = reconcileOnBoot;
