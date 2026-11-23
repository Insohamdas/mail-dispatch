import { Router, Request, Response } from 'express';
import { prisma } from '../config/prisma';
import { env } from '../config/env';

export const slackRouter = Router();

slackRouter.get('/connect', (req: Request, res: Response) => {
  const userId = (req as any).user?.id || req.query.userId;
  if (!userId) {
    return res.status(401).json({ error: 'Authentication required' });
  }

  const scopes = ['incoming-webhook'];
  const slackUrl = `https://slack.com/oauth/v2/authorize?client_id=${env.SLACK_CLIENT_ID}&scope=${scopes.join(
    ','
  )}&redirect_uri=${encodeURIComponent(env.SLACK_REDIRECT_URI)}&state=${userId}`;

  return res.redirect(slackUrl);
});

slackRouter.get('/callback', async (req: Request, res: Response) => {
  const { code, state: userId, error } = req.query;

  if (error || !code) {
    return res.redirect(`${env.FRONTEND_URL}/dashboard?slack=error`);
  }

  try {
    const tokenResponse = await fetch('https://slack.com/api/oauth.v2.access', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: env.SLACK_CLIENT_ID,
        client_secret: env.SLACK_CLIENT_SECRET,
        code: code as string,
        redirect_uri: env.SLACK_REDIRECT_URI,
      }),
    });

    const data: any = await tokenResponse.json();

    if (!data.ok) {
      console.error('Slack OAuth token exchange failed:', data.error);
      return res.redirect(`${env.FRONTEND_URL}/dashboard?slack=failed`);
    }

    const { incoming_webhook, team, access_token } = data;

    await prisma.slackIntegration.upsert({
      where: { userId: userId as string },
      update: {
        teamId: team.id,
        teamName: team.name,
        channelName: incoming_webhook.channel,
        webhookUrl: incoming_webhook.url,
        accessToken: access_token,
      },
      create: {
        userId: userId as string,
        teamId: team.id,
        teamName: team.name,
        channelName: incoming_webhook.channel,
        webhookUrl: incoming_webhook.url,
        accessToken: access_token,
      },
    });

    return res.redirect(`${env.FRONTEND_URL}/dashboard?slack=connected`);
  } catch (err: any) {
    console.error('Slack callback error:', err);
    return res.redirect(`${env.FRONTEND_URL}/dashboard?slack=error`);
  }
});

slackRouter.delete('/disconnect', async (req: Request, res: Response) => {
  const userId = (req as any).user?.id;
  if (!userId) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  await prisma.slackIntegration.deleteMany({
    where: { userId },
  });

  return res.json({ success: true, message: 'Slack integration disconnected' });
});

slackRouter.get('/status', async (req: Request, res: Response) => {
  const userId = (req as any).user?.id;
  if (!userId) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  const integration = await prisma.slackIntegration.findUnique({
    where: { userId },
  });

  return res.json({
    connected: Boolean(integration),
    integration: integration
      ? {
          teamName: integration.teamName,
          channelName: integration.channelName,
        }
      : null,
  });
});
