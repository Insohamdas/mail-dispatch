import { redisClient } from '../config/redis';
import { prisma } from '../config/prisma';
import { emailQueue, enqueueEmailJobs } from './emailQueue';

export const lastRecoveryKey = 'mail-dispatch:worker:last-recovery';

export interface ReconcilerReport {
  interruptedMarkedFailed: number;
  recoveredScheduled: number;
}

// Only inspect claims that already existed when this worker started.
export async function checkInterruptedClaims(startedAt: Date, staleMs: number) {
  const cutoff = Date.now() - staleMs;
  let interruptedMarkedFailed = 0;
  let needsFollowUp = false;
  let cursor: string | undefined;
  while (true) {
    const claims = await prisma.email.findMany({
      where: {
        status: 'SENDING',
        OR: [{ processingStartedAt: { lte: startedAt } }, { processingStartedAt: null }],
        ...(cursor ? { id: { gt: cursor } } : {}),
      },
      select: { id: true, processingStartedAt: true },
      orderBy: { id: 'asc' }, take: 250,
    });
    if (!claims.length) break;
    for (const claim of claims) {
      if ((claim.processingStartedAt?.getTime() ?? 0) > cutoff ||
          await redisClient.exists(emailQueue.toKey(`email:${claim.id}:lock`))) {
        needsFollowUp = true;
        continue;
      }
      const result = await prisma.email.updateMany({
        where: { ...claim, status: 'SENDING' },
        data: { status: 'FAILED', errorMessage: 'Delivery outcome unknown after worker restart. Check the provider before retrying.' },
      });
      interruptedMarkedFailed += result.count;
    }
    cursor = claims.at(-1)?.id;
  }
  return { interruptedMarkedFailed, needsFollowUp };
}

export async function reconcileOnBoot(startedAt = new Date(), staleMs = 120000) {
  const { interruptedMarkedFailed, needsFollowUp } = await checkInterruptedClaims(startedAt, staleMs);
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

  return { interruptedMarkedFailed, recoveredScheduled, needsFollowUp };
}

export const bootReconciler = reconcileOnBoot;
