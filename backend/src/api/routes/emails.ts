import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { prisma } from '../../config/prisma';
import { idempotencyMiddleware } from '../idempotency';
import { scheduleCampaign } from '../../services/scheduleService';
import { searchEmails, updateEmailInIndex } from '../../search/searchService';
import { emailQueue, enqueueEmailJobs } from '../../queue/emailQueue';

export const emailsRouter = Router();

const scheduleSchema = z.object({
  subject: z.string().min(1, 'Subject is required'),
  bodyTemplate: z.string().min(1, 'Email body is required'),
  recipients: z
    .array(
      z.object({
        email: z.string().email('Invalid email address'),
        variables: z.record(z.string()).optional(),
      })
    )
    .min(1, 'At least one recipient is required'),
  startTime: z
    .string()
    .datetime()
    .or(z.string())
    .transform((val) => new Date(val))
    .default(() => new Date().toISOString()),
  delayBetweenMs: z.coerce.number().min(0).default(2000),
  hourlyLimit: z.coerce.number().min(1).default(50),
  senderId: z.string().optional(),
});

emailsRouter.post(
  '/schedule',
  idempotencyMiddleware,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const validated = scheduleSchema.parse(req.body);
      const userId = (req as any).user.id;

      const result = await scheduleCampaign({
        userId,
        subject: validated.subject,
        bodyTemplate: validated.bodyTemplate,
        recipients: validated.recipients,
        startTime: validated.startTime,
        delayBetweenMs: validated.delayBetweenMs,
        hourlyLimit: validated.hourlyLimit,
        senderId: validated.senderId,
      });

      return res.status(201).json({
        success: true,
        campaignId: result.campaignId,
        totalScheduled: result.totalScheduled,
        sendersUsed: result.sendersUsed,
        firstScheduledAt: result.firstScheduledAt,
        lastScheduledAt: result.lastScheduledAt,
      });
    } catch (err) {
      next(err);
    }
  }
);

// Note: /search must precede /:id to avoid interpreting "search" as an email ID
emailsRouter.get('/search', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = (req as any).user.id;
    const q = (req.query.q as string) || '';
    const status = req.query.status as string | undefined;
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 20));

    const result = await searchEmails({
      userId,
      q,
      status,
      page,
      limit,
    });

    return res.json(result);
  } catch (err) {
    next(err);
  }
});

emailsRouter.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = (req as any).user.id;
    const tab = (req.query.tab as string)?.toLowerCase() || 'all';
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 20));
    const skip = (page - 1) * limit;

    const where: any = {
      campaign: { userId },
    };

    if (tab === 'scheduled') {
      where.status = { in: ['SCHEDULED', 'RATE_LIMITED', 'SENDING'] };
    } else if (tab === 'sent') {
      where.status = { in: ['SENT', 'FAILED'] };
    }

    const [emails, total, scheduledCount, sentCount] = await Promise.all([
      prisma.email.findMany({
        where,
        skip,
        take: limit,
        orderBy: { scheduledAt: 'desc' },
        include: {
          sender: {
            select: { id: true, displayName: true, email: true },
          },
        },
      }),
      prisma.email.count({ where }),
      prisma.email.count({
        where: {
          campaign: { userId },
          status: { in: ['SCHEDULED', 'RATE_LIMITED', 'SENDING'] },
        },
      }),
      prisma.email.count({
        where: {
          campaign: { userId },
          status: { in: ['SENT', 'FAILED'] },
        },
      }),
    ]);

    return res.json({
      emails,
      items: emails,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
      counts: {
        scheduled: scheduledCount,
        sent: sentCount,
      },
    });
  } catch (err) {
    next(err);
  }
});

emailsRouter.get('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = (req as any).user.id;
    const email = await prisma.email.findFirst({
      where: {
        id: req.params.id,
        campaign: { userId },
      },
      include: {
        sender: true,
        campaign: true,
      },
    });

    if (!email) {
      return res.status(404).json({ error: 'Email not found' });
    }

    return res.json({ email });
  } catch (err) {
    next(err);
  }
});

emailsRouter.post('/:id/retry', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = (req as any).user.id;
    const email = await prisma.email.findFirst({
      where: {
        id: req.params.id,
        campaign: { userId },
      },
    });

    if (!email) {
      return res.status(404).json({ error: 'Email not found' });
    }

    if (email.status !== 'FAILED') {
      return res.status(400).json({ error: 'Only FAILED emails can be retried' });
    }

    const jobId = `email:${email.id}`;
    const existingJob = await emailQueue.getJob(jobId);
    if (existingJob) {
      try {
        await existingJob.remove();
      } catch {}
    }

    const now = new Date();
    await prisma.email.update({
      where: { id: email.id },
      data: {
        status: 'SCHEDULED',
        scheduledAt: now,
        errorMessage: null,
      },
    });

    await enqueueEmailJobs([{ id: email.id, scheduledAt: now }]);

    updateEmailInIndex(email.id, {
      status: 'SCHEDULED',
      scheduledAt: now,
    }).catch(() => {});

    return res.json({
      success: true,
      message: 'Email successfully re-enqueued for delivery',
    });
  } catch (err) {
    next(err);
  }
});
