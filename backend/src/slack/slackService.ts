import { prisma } from '../config/prisma';
import { redisClient } from '../config/redis';

export interface RateLimitAlertParams {
  userId: string;
  senderEmail: string;
  senderId: string;
  hourWindow: string;
  hourlyLimit: number;
  nextHourIso: string;
  rescheduledCount?: number;
}

export interface RateLimitAlertResult {
  sent: boolean;
  reason?: 'not_connected' | 'deduplicated' | 'failed' | 'ok';
}

export async function notifyRateLimitHit(
  params: RateLimitAlertParams
): Promise<RateLimitAlertResult> {
  const {
    userId,
    senderEmail,
    senderId,
    hourWindow,
    hourlyLimit,
    nextHourIso,
    rescheduledCount = 1,
  } = params;

  try {
    const integration = await prisma.slackIntegration.findUnique({
      where: { userId },
    });

    if (!integration || !integration.webhookUrl) {
      return { sent: false, reason: 'not_connected' };
    }

    const lockKey = `slack_alert:${senderId}:${hourWindow}`;
    const acquired = await redisClient.set(lockKey, '1', 'EX', 3600, 'NX');

    if (!acquired) {
      return { sent: false, reason: 'deduplicated' };
    }

    const payload = {
      blocks: [
        {
          type: 'header',
          text: {
            type: 'plain_text',
            text: '⚠️ Sender Hourly Limit Reached',
            emoji: true,
          },
        },
        {
          type: 'section',
          fields: [
            {
              type: 'mrkdwn',
              text: `*Sender:*\n\`${senderEmail}\``,
            },
            {
              type: 'mrkdwn',
              text: `*Hourly Cap:*\n*${hourlyLimit}/${hourlyLimit} emails*`,
            },
            {
              type: 'mrkdwn',
              text: `*Active Window:*\n\`${hourWindow}:00 UTC\``,
            },
            {
              type: 'mrkdwn',
              text: `*Next Available Slot:*\n\`${nextHourIso}\``,
            },
          ],
        },
        {
          type: 'context',
          elements: [
            {
              type: 'mrkdwn',
              text: `Automatic rate-limit protection active. ${rescheduledCount} remaining job(s) safely rolled over to the next hour window.`,
            },
          ],
        },
      ],
    };

    const response = await fetch(integration.webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(5000),
    });

    if (!response.ok) {
      await redisClient.del(lockKey).catch(() => {});
      console.warn(`Slack webhook dispatch failed with status: ${response.status}`);
      return { sent: false, reason: 'failed' };
    }

    return { sent: true, reason: 'ok' };
  } catch (err: any) {
    const lockKey = `slack_alert:${senderId}:${hourWindow}`;
    await redisClient.del(lockKey).catch(() => {});
    console.warn(`Slack alert error for sender ${senderEmail}: ${err.message}`);
    return { sent: false, reason: 'failed' };
  }
}
