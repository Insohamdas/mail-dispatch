import { Router, Request, Response } from 'express';
import { emailQueue, EMAIL_QUEUE_NAME } from '../../queue/emailQueue';
import { prisma } from '../../config/prisma';
import { env } from '../../config/env';
import { retryFailedEmail } from '../../services/retryEmail';

export const queueRouter = Router();

queueRouter.get('/stats', async (_req: Request, res: Response) => {
  try {
    const counts = await emailQueue.getJobCounts(
      'active',
      'completed',
      'failed',
      'delayed',
      'waiting',
      'paused'
    );

    const isPaused = await emailQueue.isPaused();

    return res.json({
      queueName: EMAIL_QUEUE_NAME,
      concurrency: env.WORKER_CONCURRENCY,
      isPaused,
      counts: {
        active: counts.active ?? 0,
        delayed: counts.delayed ?? 0,
        waiting: counts.waiting ?? 0,
        completed: counts.completed ?? 0,
        failed: counts.failed ?? 0,
        paused: counts.paused ?? 0,
        total:
          (counts.active ?? 0) +
          (counts.delayed ?? 0) +
          (counts.waiting ?? 0) +
          (counts.completed ?? 0) +
          (counts.failed ?? 0),
      },
      timestamp: new Date().toISOString(),
    });
  } catch (err: any) {
    return res.status(500).json({ error: err.message || 'Failed to fetch queue stats' });
  }
});

queueRouter.get('/jobs', async (req: Request, res: Response) => {
  try {
    const status = (req.query.status as string) || 'all';
    const page = Math.max(1, parseInt((req.query.page as string) || '1', 10));
    const limit = Math.min(100, Math.max(1, parseInt((req.query.limit as string) || '25', 10)));
    const start = (page - 1) * limit;
    const end = start + limit - 1;

    let types: any[] = ['active', 'delayed', 'waiting', 'completed', 'failed'];
    if (status !== 'all' && types.includes(status)) {
      types = [status];
    }

    const jobs = await emailQueue.getJobs(types as any, start, end, true);

    const emailIds = jobs.map((j) => j.data?.emailId).filter(Boolean);
    const emails =
      emailIds.length > 0
        ? await prisma.email.findMany({
            where: { id: { in: emailIds } },
            include: { sender: true },
          })
        : [];

    const emailMap = new Map(emails.map((e) => [e.id, e]));

    const enrichedJobs = await Promise.all(
      jobs.map(async (job) => {
        const state = await job.getState();
        const email = emailMap.get(job.data?.emailId);

        return {
          id: job.id,
          name: job.name,
          emailId: job.data?.emailId,
          recipient: email?.recipient || 'Unknown',
          subject: email?.subject || 'No Subject',
          senderEmail: email?.sender?.email || '',
          dbStatus: email?.status || '',
          state,
          delay: job.delay,
          timestamp: job.timestamp,
          processedOn: job.processedOn,
          finishedOn: job.finishedOn,
          attemptsMade: job.attemptsMade,
          failedReason: job.failedReason,
        };
      })
    );

    const counts = await emailQueue.getJobCounts(...(types as any));
    const total = Object.values(counts).reduce((a, b) => a + b, 0);

    return res.json({
      jobs: enrichedJobs,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (err: any) {
    return res.status(500).json({ error: err.message || 'Failed to fetch queue jobs' });
  }
});

queueRouter.post('/retry/:id', async (req: Request, res: Response) => {
  try {
    const job = await emailQueue.getJob(req.params.id);
    if (!job) {
      return res.status(404).json({ error: 'Job not found in queue' });
    }
    if (!(await retryFailedEmail(job.data.emailId))) {
      return res.status(409).json({ error: 'This email is no longer ready to retry' });
    }
    return res.json({ success: true, message: `Job ${job.id} re-queued for execution` });
  } catch (err: any) {
    return res.status(500).json({ error: err.message || 'Failed to retry job' });
  }
});

queueRouter.post('/retry-all', async (_req: Request, res: Response) => {
  try {
    const failedJobs = await emailQueue.getFailed(0, 100);
    let retriedCount = 0;
    for (const job of failedJobs) {
      if (await retryFailedEmail(job.data.emailId)) retriedCount++;
    }
    return res.json({ success: true, retriedCount });
  } catch (err: any) {
    return res.status(500).json({ error: err.message || 'Failed to retry all jobs' });
  }
});
