import { redisClient } from '../config/redis';

export interface SlackRateLimitAlertParams {
  webhookUrl: string;
  senderEmail: string;
  hourStr: string;
  limit: number;
}

export async function notifyRateLimitHit(params: SlackRateLimitAlertParams): Promise<boolean> {
  const { webhookUrl, senderEmail, hourStr, limit } = params;
  if (!webhookUrl) return false;

  const lockKey = `slack_alert:${senderEmail}:${hourStr}`;
  const acquired = await redisClient.set(lockKey, '1', 'EX', 3600, 'NX');
  if (!acquired) {
    return false;
  }

  const payload = {
    blocks: [
      {
        type: 'header',
        text: {
          type: 'plain_text',
          text: 'Sender Hourly Rate Limit Reached',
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
            text: `*Hourly Cap:*\n*${limit} emails/hr*`,
          },
          {
            type: 'mrkdwn',
            text: `*Time Window:*\n\`${hourStr}:00 UTC\``,
          },
          {
            type: 'mrkdwn',
            text: `*Action Taken:*\nDelayed to next hour window`,
          },
        ],
      },
      {
        type: 'context',
        elements: [
          {
            type: 'mrkdwn',
            text: 'Remaining jobs preserved and rescheduled automatically.',
          },
        ],
      },
    ],
  };

  try {
    const response = await fetch(webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    return response.ok;
  } catch (error: any) {
    console.warn(`Failed to dispatch Slack alert for ${senderEmail}:`, error.message);
    return false;
  }
}
