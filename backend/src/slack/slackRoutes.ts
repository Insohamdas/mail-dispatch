import crypto from 'crypto';
import { Router, Request, Response } from 'express';
import { env } from '../config/env';
import { redisClient } from '../config/redis';
import { prisma } from '../config/prisma';
import { requireAuth } from '../auth/authMiddleware';

export const slackRoutes = Router();

slackRoutes.get('/connect', requireAuth, async (req: Request, res: Response) => {
  const userId = (req as any).user.id;
  const state = crypto.randomBytes(32).toString('hex');
  await redisClient.set(`oauth_state:slack:${state}`, userId, 'EX', 600);

  const params = new URLSearchParams({
    client_id: env.SLACK_CLIENT_ID,
    scope: 'incoming-webhook',
    redirect_uri: env.SLACK_REDIRECT_URI,
    state,
  });

  return res.redirect(`https://slack.com/oauth/v2/authorize?${params.toString()}`);
});

slackRoutes.get('/callback', async (req: Request, res: Response) => {
  const { code, state, error } = req.query;

  if (error || !code || !state) {
    return res.redirect(`${env.FRONTEND_URL}/dashboard?slack=error`);
  }

  const stateKey = `oauth_state:slack:${state}`;
  const userId = await redisClient.get(stateKey);

  if (!userId) {
    return res.redirect(`${env.FRONTEND_URL}/dashboard?slack=error`);
  }

  await redisClient.del(stateKey);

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

    if (!data.ok || !data.incoming_webhook?.url) {
      console.error('Slack OAuth token exchange failed:', data.error);
      return res.redirect(`${env.FRONTEND_URL}/dashboard?slack=failed`);
    }

    const { incoming_webhook, team, access_token } = data;

    await prisma.slackIntegration.upsert({
      where: { userId },
      update: {
        teamId: team.id,
        teamName: team.name,
        channelName: incoming_webhook.channel,
        webhookUrl: incoming_webhook.url,
        accessToken: access_token,
      },
      create: {
        userId,
        teamId: team.id,
        teamName: team.name,
        channelName: incoming_webhook.channel,
        webhookUrl: incoming_webhook.url,
        accessToken: access_token,
      },
    });

    return res.redirect(`${env.FRONTEND_URL}/dashboard?slack=connected`);
  } catch (err: any) {
    console.error('Slack OAuth callback exception:', err);
    return res.redirect(`${env.FRONTEND_URL}/dashboard?slack=error`);
  }
});

slackRoutes.get('/status', requireAuth, async (req: Request, res: Response) => {
  const userId = (req as any).user.id;

  const integration = await prisma.slackIntegration.findUnique({
    where: { userId },
    select: {
      teamName: true,
      channelName: true,
      connectedAt: true,
    },
  });

  return res.json({
    connected: Boolean(integration),
    teamName: integration?.teamName,
    channelName: integration?.channelName,
    connectedAt: integration?.connectedAt ? integration.connectedAt.toISOString() : undefined,
  });
});

slackRoutes.delete('/disconnect', requireAuth, async (req: Request, res: Response) => {
  const userId = (req as any).user.id;

  await prisma.slackIntegration.deleteMany({
    where: { userId },
  });

  return res.json({ ok: true, connected: false });
});

export const slackRouter = slackRoutes;
