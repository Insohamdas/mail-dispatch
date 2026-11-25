import { Worker, DelayedError, UnrecoverableError, Job } from 'bullmq';
import { redisConnection } from '../config/redis';
import { prisma } from '../config/prisma';
import { env } from '../config/env';
import {
  reserveSlotAndQuota,
  refundQuota,
  getHourWindow,
  getNextHourStartMs,
} from '../rateLimiter';
import { sendEmailViaSender } from '../mail/smtpPool';
import {
  EMAIL_QUEUE_NAME,
  EmailJobData,
  getPendingEmailSchedule,
  pendingEmailStatuses,
  syncEmailJobSchedule,
} from './emailQueue';
import { updateEmailInIndex } from '../search/searchService';
import { notifyRateLimitHit } from '../slack/slackService';

export const emailWorker = new Worker<EmailJobData>(
  EMAIL_QUEUE_NAME,
  async (job: Job<EmailJobData>, token?: string) => {
    const { emailId } = job.data;

    if (!token) {
      throw new Error('Worker token is required for delay manipulations');
    }

    const email = await prisma.email.findUnique({
      where: { id: emailId },
      include: {
        sender: true,
        campaign: true,
      },
    });

    if (!email || !pendingEmailStatuses.includes(email.status)) {
      return { skipped: true };
    }

    const defer = async (target: number, expectedSchedule: Date) => {
      await job.moveToDelayed(target, token);
      try {
        const current = await getPendingEmailSchedule(emailId);
        if (current && current.getTime() !== expectedSchedule.getTime()) {
          await syncEmailJobSchedule(emailId);
        }
      } catch (err) {
        console.error('Unable to synchronize a delayed email:', err);
      }
      throw new DelayedError();
    };

    const deferIfPending = async () => {
      const current = await getPendingEmailSchedule(emailId);
      if (!current) return { skipped: true };
      return defer(Math.max(Date.now(), current.getTime()), current);
    };

    const effectiveLimit = Math.min(email.sender.hourlyLimit, email.campaign.hourlyLimit);
    const effectiveDelay = Math.max(email.sender.minDelayMs, email.campaign.delayBetweenMs);

    let smtpAccepted = false;
    try {
      if (email.scheduledAt.getTime() > Date.now()) {
        return await defer(email.scheduledAt.getTime(), email.scheduledAt);
      }

      const nowMs = Date.now();
      const reservationDate = new Date(nowMs);
      const hourWindow = getHourWindow(reservationDate);
      const nextHourStartMs = getNextHourStartMs(reservationDate);
      const notifySenderLimit = () => notifyRateLimitHit({
        userId: email.campaign.userId,
        senderEmail: email.sender.email,
        senderId: email.senderId,
        hourWindow,
        hourlyLimit: email.sender.hourlyLimit,
        nextHourIso: new Date(nextHourStartMs).toISOString(),
      });
      const reservation = await reserveSlotAndQuota({
        senderId: email.senderId,
        nowMs,
        hourlyLimit: effectiveLimit,
        minDelayMs: effectiveDelay,
      });

      if (reservation.status === 'HOUR_FULL') {
        const jitter = Math.floor(Math.random() * 5000);
        const targetTs = nextHourStartMs + jitter;

        const rescheduled = await prisma.email.updateMany({
          where: { id: emailId, status: { in: pendingEmailStatuses }, scheduledAt: email.scheduledAt },
          data: {
            status: 'RATE_LIMITED',
            scheduledAt: new Date(targetTs),
          },
        });
        if (!rescheduled.count) return await deferIfPending();

        updateEmailInIndex(emailId, {
          status: 'RATE_LIMITED',
          scheduledAt: new Date(targetTs),
        }).catch(() => {});

        if (reservation.count >= email.sender.hourlyLimit) await notifySenderLimit();

        return await defer(targetTs, new Date(targetTs));
      }

      if (reservation.status === 'WAIT') {
        const jitter = Math.floor(Math.random() * 200);
        const targetTs = reservation.nextTs + jitter;
        return await defer(targetTs, email.scheduledAt);
      }

      const claimResult = await prisma.email.updateMany({
        where: {
          id: email.id,
          status: { in: pendingEmailStatuses },
          scheduledAt: { lte: new Date() },
        },
        data: {
          status: 'SENDING',
          processingStartedAt: new Date(),
        },
      });

      if (claimResult.count === 0) {
        await refundQuota(email.sender.id, hourWindow);
        return await deferIfPending();
      }

      if (reservation.count === email.sender.hourlyLimit) await notifySenderLimit();

      const [message, attachments] = await Promise.all([
        prisma.email.findUniqueOrThrow({
          where: { id: emailId },
          select: { recipient: true, subject: true, body: true, bodyHtml: true },
        }),
        prisma.campaignAttachment.findMany({
          where: { campaignId: email.campaignId },
          select: { filename: true, content: true, contentType: true },
        }),
      ]);

      const sendResult = await sendEmailViaSender(email.sender, {
        to: message.recipient,
        subject: message.subject,
        text: message.body,
        html: message.bodyHtml ?? undefined,
        attachments,
      });

      smtpAccepted = true;
      await prisma.email.update({
        where: { id: emailId },
        data: {
          status: 'SENT',
          sentAt: new Date(),
          messageId: sendResult.messageId,
          previewUrl: sendResult.previewUrl,
          errorMessage: null,
        },
      });

      updateEmailInIndex(emailId, {
        status: 'SENT',
        sentAt: new Date(),
        previewUrl: sendResult.previewUrl,
      }).catch(() => {});

      return { success: true, messageId: sendResult.messageId };
    } catch (err: any) {
      if (err instanceof DelayedError || err?.name === 'DelayedError') {
        throw err;
      }

      if (smtpAccepted) {
        const message = 'SMTP accepted the message but delivery could not be recorded. Check the provider before retrying.';
        await prisma.email.updateMany({
          where: { id: emailId, status: 'SENDING' },
          data: { status: 'FAILED', errorMessage: message },
        }).catch(() => {});
        throw new UnrecoverableError(message);
      }

      const maxAttempts = job.opts.attempts ?? 3;
      if (job.attemptsMade + 1 < maxAttempts) {
        await prisma.email
          .update({
            where: { id: emailId },
            data: {
              status: 'SCHEDULED',
              processingStartedAt: null,
              errorMessage: err.message || 'Delivery failed, will retry',
            },
          })
          .catch(() => {});
      } else {
        await prisma.email
          .update({
            where: { id: emailId },
            data: {
              status: 'FAILED',
              errorMessage: err.message || 'Delivery failed after maximum retries',
            },
          })
          .catch(() => {});

        updateEmailInIndex(emailId, {
          status: 'FAILED',
        }).catch(() => {});
      }

      throw err;
    }
  },
  {
    connection: redisConnection,
    autorun: false,
    concurrency: env.WORKER_CONCURRENCY,
    maxStartedAttempts: 500,
  }
);

export function createEmailWorker() {
  return emailWorker;
}
