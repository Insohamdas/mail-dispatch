import { Router, Request, Response, NextFunction } from 'express';
import { EmailStatus, Prisma } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../../config/prisma';
import { idempotencyMiddleware } from '../idempotency';
import { scheduleCampaign } from '../../services/scheduleService';
import { removeEmailFromIndex, searchEmails, updateEmailInIndex } from '../../search/searchService';
import { emailQueue, pendingEmailStatuses, syncEmailJobSchedule } from '../../queue/emailQueue';
import { retryFailedEmail } from '../../services/retryEmail';
import { sanitizeEmailBody } from '../../mail/formatEmailBody';

export const emailsRouter = Router();

const maxAttachmentBytes = 5 * 1024 * 1024;
const editEmailSchema = z.object({
  recipient: z.string().trim().email().transform((value) => value.toLowerCase()),
  subject: z.string().trim().min(1),
  scheduledAt: z.string().datetime().transform((value) => new Date(value)).optional(),
  body: z.object({ text: z.string().refine((value) => value.trim().length > 0), html: z.string() }).optional(),
});
const updateEmailSchema = z.union([
  z.object({ starred: z.boolean() }).strict(),
  editEmailSchema.strict(),
]);
const deleteEmailSchema = z.object({ status: z.nativeEnum(EmailStatus) });
const attachmentSchema = z.object({
  filename: z.string().min(1).max(255).regex(/^[^/\\\x00-\x1f\x7f]+$/, 'Invalid attachment filename'),
  contentType: z.string().max(127).regex(/^[a-z0-9][a-z0-9!#$&^_.+-]*\/[a-z0-9][a-z0-9!#$&^_.+-]*$/i)
    .transform((value) => value.toLowerCase())
    .optional(),
  content: z.string()
    .max(Math.ceil(maxAttachmentBytes / 3) * 4)
    .regex(/^[A-Za-z0-9+/]*={0,2}$/, 'Invalid attachment content')
    .refine((value) => value.length % 4 === 0, 'Invalid attachment content')
    .transform((value) => Buffer.from(value, 'base64')),
});

const scheduleSchema = z.object({
  subject: z.string().min(1, 'Subject is required'),
  bodyTemplate: z.string().min(1, 'Email body is required'),
  bodyHtmlTemplate: z.string().optional(),
  recipients: z
    .array(
      z.object({
        email: z.string().email('Invalid email address'),
        variables: z.record(z.string(), z.string()).optional(),
      })
    )
    .min(1, 'At least one recipient is required')
    .max(10000, 'Schedule up to 10,000 recipients per request'),
  startTime: z.iso.datetime({ offset: true })
    .transform((val) => new Date(val))
    .default(() => new Date()),
  delayBetweenMs: z.coerce.number().int().min(0).max(3600000).default(2000),
  hourlyLimit: z.coerce.number().int().min(1).max(100000).default(50),
  senderId: z.string().optional(),
  attachments: z.array(attachmentSchema)
    .max(10, 'Attach up to 10 files')
    .refine(
      (files) => files.reduce((total, file) => total + file.content.length, 0) <= maxAttachmentBytes,
      'Attachments must total 5 MB or less'
    )
    .optional(),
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
        bodyHtmlTemplate: validated.bodyHtmlTemplate,
        recipients: validated.recipients,
        startTime: validated.startTime,
        delayBetweenMs: validated.delayBetweenMs,
        hourlyLimit: validated.hourlyLimit,
        senderId: validated.senderId,
        attachments: validated.attachments,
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

    const currentEmails = await prisma.email.findMany({
      where: { id: { in: result.items.map(({ id }) => id) }, campaign: { userId } },
      select: { id: true, starred: true, recipient: true, subject: true, body: true, status: true, sentAt: true, previewUrl: true, scheduledAt: true },
    });
    const currentById = new Map(currentEmails.map((email) => [email.id, email]));
    const items = result.items.flatMap((hit) => {
      const email = currentById.get(hit.id);
      return email ? [{ ...hit, ...email }] : [];
    });
    return res.json({ ...result, items });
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

emailsRouter.get('/engine', async (req, res, next) => {
  try {
    const page = z.coerce.number().int().min(1).max(10000000).default(1).parse(req.query.page);
    const where = { campaign: { userId: (req as any).user.id as string } };
    const limit = 20;
    const countQuery = prisma.email.groupBy({ by: ['status'], orderBy: { status: 'asc' }, where, _count: { _all: true } });
    const [emails, counts] = await prisma.$transaction([
      prisma.email.findMany({
        where, orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        skip: (page - 1) * limit, take: limit,
        select: { id: true, recipient: true, subject: true, scheduledAt: true, sentAt: true, status: true, errorMessage: true },
      }),
      countQuery,
    ]);
    const jobs = await Promise.all(emails.map(async (email) => ({
      ...email, queueState: await emailQueue.getJobState(`email:${email.id}`),
    })));
    const total = counts.reduce((sum, row) => sum + row._count._all, 0);
    res.set('Cache-Control', 'no-store').json({ jobs, counts: Object.fromEntries(counts.map(row => [row.status, row._count._all])), totalPages: Math.ceil(total / limit) });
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
        campaign: {
          include: { attachments: { select: { id: true, filename: true, contentType: true } } },
        },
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

emailsRouter.get('/:id/attachments/:attachmentId', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = (req as any).user.id;
    const attachment = await prisma.campaignAttachment.findFirst({
      where: {
        id: req.params.attachmentId,
        campaign: { userId, emails: { some: { id: req.params.id } } },
      },
      select: { filename: true, content: true },
    });

    if (!attachment) {
      return res.status(404).json({ error: 'Attachment not found' });
    }

    return res.set({ 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' })
      .attachment(attachment.filename)
      .type('application/octet-stream')
      .send(attachment.content);
  } catch (err) {
    next(err);
  }
});

emailsRouter.patch('/:id', async (req: Request, res: Response, next: NextFunction) => {
  const where = { id: req.params.id, campaign: { userId: (req as any).user.id } };
  try {
    const update = updateEmailSchema.parse(req.body);
    if ('starred' in update) {
      const result = await prisma.email.updateMany({ where, data: { starred: update.starred } });
      return result.count
        ? res.json(update)
        : res.status(404).json({ error: 'Email not found' });
    }

    const { recipient, subject, body, scheduledAt } = update;
    if (scheduledAt && !(scheduledAt.getTime() > Date.now())) {
      return res.status(400).json({ error: 'Choose a scheduled time in the future.' });
    }
    const result = await prisma.email.updateMany({
      where: { ...where, status: { in: pendingEmailStatuses } },
      data: {
        recipient,
        subject,
        ...(scheduledAt && { scheduledAt, status: EmailStatus.SCHEDULED }),
        ...(body && { body: body.text, bodyHtml: sanitizeEmailBody(body.html) || null }),
      },
    });
    if (!result.count) {
      const email = await prisma.email.findFirst({ where, select: { id: true } });
      return email
        ? res.status(409).json({ error: 'Only emails awaiting delivery can be edited' })
        : res.status(404).json({ error: 'Email not found' });
    }

    if (scheduledAt) {
      try {
        await syncEmailJobSchedule(req.params.id);
      } catch (err) {
        console.error('Unable to update the scheduled job:', err);
        return res.status(503).json({ error: 'The new time was saved. The queue could not be updated. Try saving again.' });
      }
    }
    await updateEmailInIndex(req.params.id, {
      recipient,
      subject,
      ...(body && { body: body.text }),
      ...(scheduledAt && { scheduledAt, status: EmailStatus.SCHEDULED }),
    }, true).catch(() => {});
    return res.json({ success: true });
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
      return res.status(409).json({ error: 'This recipient already has an email in this campaign' });
    }
    next(err);
  }
});

emailsRouter.delete('/:id', async (req: Request, res: Response, next: NextFunction) => {
  const where = { id: req.params.id, campaign: { userId: (req as any).user.id } };
  try {
    const { status } = deleteEmailSchema.parse(req.body);
    if (status === 'SENDING') {
      return res.status(409).json({ error: 'This email is currently being sent' });
    }

    const result = await prisma.email.deleteMany({
      where: { ...where, status: { in: pendingEmailStatuses.includes(status) ? pendingEmailStatuses : [status] } },
    });
    if (!result.count) {
      const email = await prisma.email.findFirst({ where, select: { id: true } });
      return email
        ? res.status(409).json({ error: 'The email status changed. Refresh and try again.' })
        : res.status(404).json({ error: 'Email not found' });
    }

    await emailQueue.remove(`email:${req.params.id}`).catch(error => {
      console.warn('Could not remove deleted email job', req.params.id, error);
    });
    await removeEmailFromIndex(req.params.id);
    return res.json({ success: true });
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

    if (!(await retryFailedEmail(email.id, userId))) {
      return res.status(409).json({ error: 'This email is no longer ready to retry' });
    }

    return res.json({
      success: true,
      message: 'Email successfully re-enqueued for delivery',
    });
  } catch (err) {
    next(err);
  }
});
