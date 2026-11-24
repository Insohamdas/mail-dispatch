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
      errorMessage: 'Interrupted by worker restart',
    },
  });

  const interruptedMarkedFailed = interruptedResult.count;

  const pendingEmails = await prisma.email.findMany({
    where: {
      status: { in: ['SCHEDULED', 'RATE_LIMITED'] },
    },
    select: {
      id: true,
      scheduledAt: true,
    },
  });

  const missingFromQueue: Array<{ id: string; scheduledAt: Date }> = [];

  for (const email of pendingEmails) {
    const job = await emailQueue.getJob(`email:${email.id}`);
    if (!job) {
      missingFromQueue.push(email);
    }
  }

  if (missingFromQueue.length > 0) {
    await enqueueEmailJobs(missingFromQueue);
  }

  return {
    interruptedMarkedFailed,
    recoveredScheduled: missingFromQueue.length,
  };
}

export const bootReconciler = reconcileOnBoot;
