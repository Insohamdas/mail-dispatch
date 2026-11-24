import { prisma } from '../config/prisma';
import { emailQueue, enqueueEmailJobs } from '../queue/emailQueue';
import { updateEmailInIndex } from '../search/searchService';

export async function retryFailedEmail(emailId: string, userId?: string) {
  const job = await emailQueue.getJob(`email:${emailId}`);
  const state = await job?.getState();
  if (state && state !== 'failed' && state !== 'completed' && state !== 'unknown') return false;

  const scheduledAt = new Date();
  const result = await prisma.email.updateMany({
    where: { id: emailId, status: 'FAILED', ...(userId ? { campaign: { userId } } : {}) },
    data: { status: 'SCHEDULED', scheduledAt, processingStartedAt: null, errorMessage: null },
  });
  if (!result.count) return false;

  if (job && (state === 'failed' || state === 'completed')) {
    await job.retry(state, { resetAttemptsMade: true, resetAttemptsStarted: true });
  } else {
    await enqueueEmailJobs([{ id: emailId, scheduledAt }]);
  }
  updateEmailInIndex(emailId, { status: 'SCHEDULED', scheduledAt }).catch(() => {});
  return true;
}
