import { Worker, DelayedError, Job } from 'bullmq';
import { redisConnection, redisClient } from '../config/redis';
import { prisma } from '../config/prisma';
import { env } from '../config/env';
import {
  reserveSlotAndQuota,
  refundQuota,
  getHourWindow,
  getNextHourStartMs,
} from '../rateLimiter';
import { sendEmailViaSender } from '../mail/smtpPool';
import { EMAIL_QUEUE_NAME, EmailJobData } from './emailQueue';
import { updateEmailInIndex } from '../search/searchService';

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
        campaign: {
          include: {
            user: {
              include: {
                slackIntegration: true,
              },
            },
          },
        },
      },
    });

    if (!email || email.status === 'SENT' || email.status === 'FAILED') {
      return { skipped: true };
    }

    const hourWindow = getHourWindow();
    const nextHourStartMs = getNextHourStartMs();

    const effectiveLimit = Math.min(email.sender.hourlyLimit, email.campaign.hourlyLimit);
    const effectiveDelay = Math.max(email.sender.minDelayMs, email.campaign.delayBetweenMs);

    try {
      const reservation = await reserveSlotAndQuota({
        senderId: email.senderId,
        hourlyLimit: effectiveLimit,
        minDelayMs: effectiveDelay,
      });

      if (reservation.status === 'HOUR_FULL') {
        const jitter = Math.floor(Math.random() * 5000);
        const targetTs = nextHourStartMs + jitter;

        await prisma.email.update({
          where: { id: emailId },
          data: {
            status: 'RATE_LIMITED',
            scheduledAt: new Date(targetTs),
          },
        });

        updateEmailInIndex(emailId, {
          status: 'RATE_LIMITED',
          scheduledAt: new Date(targetTs),
        }).catch(() => {});

        const webhookUrl = email.campaign.user.slackIntegration?.webhookUrl;
        if (webhookUrl) {
          try {
            const lockKey = `slack_alert:${email.sender.id}:${hourWindow}`;
            const lock = await redisClient.set(lockKey, '1', 'EX', 3600, 'NX');
            if (lock === 'OK') {
              await fetch(webhookUrl, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  text: `⚠️ Rate limit reached for sender ${email.sender.email} (${effectiveLimit} emails/hr). Remaining campaign emails deferred to next hour window.`,
                }),
              });
            }
          } catch {}
        }

        await job.moveToDelayed(targetTs, token);
        throw new DelayedError();
      }

      if (reservation.status === 'WAIT') {
        const jitter = Math.floor(Math.random() * 200);
        const targetTs = reservation.nextTs + jitter;
        await job.moveToDelayed(targetTs, token);
        throw new DelayedError();
      }

      const claimResult = await prisma.email.updateMany({
        where: {
          id: email.id,
          status: { in: ['SCHEDULED', 'RATE_LIMITED'] },
        },
        data: {
          status: 'SENDING',
          processingStartedAt: new Date(),
        },
      });

      if (claimResult.count === 0) {
        await refundQuota(email.sender.id, hourWindow);
        return { skipped: true };
      }

      const sendResult = await sendEmailViaSender(email.sender, {
        to: email.recipient,
        subject: email.subject,
        text: email.body,
      });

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
    concurrency: env.WORKER_CONCURRENCY,
    maxStartedAttempts: 500,
  }
);

export function createEmailWorker() {
  return emailWorker;
}
