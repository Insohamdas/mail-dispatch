import { prisma } from '../config/prisma';
import { redisClient } from '../config/redis';

export interface RateLimitAlertParams {
  userId: string;
  senderEmail: string;
  senderId: string;
  hourWindow: string;
  hourlyLimit: number;
  nextHourIso: string;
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
  } = params;

  let acquiredKey: string | undefined;
  try {
    const integration = await prisma.slackIntegration.findUnique({
      where: { userId },
      select: { id: true, connectedAt: true, webhookUrl: true },
    });

    if (!integration || !integration.webhookUrl) {
      return { sent: false, reason: 'not_connected' };
    }

    const lockKey = `slack_alert:${integration.id}:${integration.connectedAt.getTime()}:${senderId}:${hourWindow}`;
    const acquired = await redisClient.set(lockKey, '1', 'EX', 3600, 'NX');

    if (!acquired) {
      return { sent: false, reason: 'deduplicated' };
    }
    acquiredKey = lockKey;

    const payload = {
      text: 'Sender hourly limit reached',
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
              type: 'plain_text',
              text: `Sender\n${senderEmail}`,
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
      ],
    };

    const response = await fetch(integration.webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(5000),
      redirect: 'error',
    });

    if (!response.ok) {
      await redisClient.del(lockKey).catch(() => {});
      console.warn(`Slack webhook dispatch failed with status: ${response.status}`);
      return { sent: false, reason: 'failed' };
    }

    return { sent: true, reason: 'ok' };
  } catch {
    if (acquiredKey) await redisClient.del(acquiredKey).catch(() => {});
    console.warn(`Slack alert failed for sender ${senderId}`);
    return { sent: false, reason: 'failed' };
  }
}
