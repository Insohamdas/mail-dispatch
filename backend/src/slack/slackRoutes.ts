import crypto from 'crypto';
import { Router } from 'express';
import { z } from 'zod';
import { env } from '../config/env';
import { redisClient } from '../config/redis';
import { prisma } from '../config/prisma';
import { requireAuth } from '../auth/authMiddleware';

export const slackRoutes = Router();

const slackInstallation = z.object({
  ok: z.literal(true),
  access_token: z.string().min(1),
  team: z.object({ id: z.string().min(1), name: z.string().min(1) }),
  incoming_webhook: z.object({
    channel: z.string().min(1),
    url: z.string().regex(/^https:\/\/hooks\.slack\.com\/services\/[\w/-]+$/),
  }),
});

const dashboardResult = (result: string) => `${env.FRONTEND_URL}/dashboard?slack=${result}`;
const stateKey = (userId: string, state: string) => `oauth_state:slack:${userId}:${state}`;

const localWebhookSetup = env.NODE_ENV === 'development' &&
  /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?\/api\/slack\/callback$/.test(env.SLACK_REDIRECT_URI);

slackRoutes.post('/webhook', requireAuth, async (req, res, next) => {
  if (!localWebhookSetup) return res.sendStatus(404);
  if (!req.is('application/json')) return res.sendStatus(415);
  const parsed = z.string().trim().max(512)
    .regex(/^https:\/\/hooks\.slack\.com\/services\/[A-Za-z0-9_-]+\/[A-Za-z0-9_-]+\/[A-Za-z0-9_-]+$/)
    .safeParse(req.body?.webhookUrl);
  if (!parsed.success) return res.status(400).json({ error: 'Enter the incoming webhook URL issued by Slack.' });
  try {
    const userId = (req.user as { id: string }).id;
    const connection = {
      webhookUrl: parsed.data, connectedAt: new Date(), channelName: 'Slack webhook',
      teamName: '', teamId: '', accessToken: '',
    };
    await prisma.slackIntegration.upsert({ where: { userId }, update: connection, create: { userId, ...connection } });
    return res.json({ ok: true });
  } catch (err) {
    return next(err);
  }
});

slackRoutes.get('/connect', requireAuth, async (req, res) => {
  if (!env.SLACK_CLIENT_ID || env.SLACK_CLIENT_ID === 'your-slack-client-id' ||
      !env.SLACK_CLIENT_SECRET || env.SLACK_CLIENT_SECRET === 'your-slack-client-secret') {
    return res.redirect(dashboardResult('unconfigured'));
  }

  try {
    const userId = (req.user as { id: string }).id;
    const state = crypto.randomBytes(32).toString('hex');
    await redisClient.set(stateKey(userId, state), '1', 'EX', 600);

    const params = new URLSearchParams({
      client_id: env.SLACK_CLIENT_ID,
      scope: 'incoming-webhook',
      redirect_uri: env.SLACK_REDIRECT_URI,
      state,
    });
    return res.redirect(`https://slack.com/oauth/v2/authorize?${params.toString()}`);
  } catch {
    return res.redirect(dashboardResult('error'));
  }
});

slackRoutes.get('/callback', requireAuth, async (req, res) => {
  const { code, state, error } = req.query;
  if (typeof state !== 'string' || !/^[a-f0-9]{64}$/.test(state)) {
    return res.redirect(dashboardResult('error'));
  }

  try {
    const userId = (req.user as { id: string }).id;
    const pending = await redisClient.getdel(stateKey(userId, state));
    if (!pending || error || typeof code !== 'string' || !code) {
      return res.redirect(dashboardResult('error'));
    }

    const tokenResponse = await fetch('https://slack.com/api/oauth.v2.access', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: env.SLACK_CLIENT_ID,
        client_secret: env.SLACK_CLIENT_SECRET,
        code,
        redirect_uri: env.SLACK_REDIRECT_URI,
      }),
      signal: AbortSignal.timeout(10000),
      redirect: 'error',
    });

    const installation = slackInstallation.safeParse(await tokenResponse.json());
    if (!tokenResponse.ok || !installation.success) {
      console.warn('Slack OAuth token exchange failed');
      return res.redirect(dashboardResult('error'));
    }

    const { incoming_webhook, team, access_token } = installation.data;
    const connection = {
      teamId: team.id,
      teamName: team.name,
      channelName: incoming_webhook.channel,
      webhookUrl: incoming_webhook.url,
      accessToken: access_token,
      connectedAt: new Date(),
    };
    await prisma.slackIntegration.upsert({
      where: { userId },
      update: connection,
      create: { userId, ...connection },
    });

    return res.redirect(dashboardResult('connected'));
  } catch {
    console.warn('Slack OAuth callback failed');
    return res.redirect(dashboardResult('error'));
  }
});

slackRoutes.get('/status', requireAuth, async (req, res, next) => {
  try {
    const userId = (req.user as { id: string }).id;
    const integration = await prisma.slackIntegration.findUnique({
      where: { userId },
      select: { teamName: true, channelName: true, connectedAt: true },
    });

    return res.json({ connected: Boolean(integration), localWebhookSetup, ...integration });
  } catch (err) {
    return next(err);
  }
});

slackRoutes.post('/test', requireAuth, async (req, res, next) => {
  if (!req.is('application/json')) return res.sendStatus(415);
  try {
    const userId = (req.user as { id: string }).id;
    const integration = await prisma.slackIntegration.findUnique({
      where: { userId }, select: { webhookUrl: true },
    });
    if (!integration) return res.status(409).json({ error: 'Connect Slack first.' });
    const allowed = await redisClient.set(`slack_test:${userId}`, '1', 'EX', 15, 'NX');
    if (!allowed) return res.status(429).json({ error: 'Wait 15 seconds before testing again.' });
    try {
      const response = await fetch(integration.webhookUrl, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: 'Mail Dispatch test message. Your Slack alerts are connected.' }),
        signal: AbortSignal.timeout(5000), redirect: 'error',
      });
      if (!response.ok || (await response.text()).trim() !== 'ok') {
        return res.status(502).json({ error: `Slack rejected the test (HTTP ${response.status}). Check the channel and reconnect Slack.` });
      }
    } catch {
      return res.status(502).json({ error: 'Could not reach Slack. Check your network and try again.' });
    }
    return res.json({ ok: true });
  } catch (error) {
    return next(error);
  }
});

slackRoutes.delete('/disconnect', requireAuth, async (req, res, next) => {
  try {
    const userId = (req.user as { id: string }).id;
    await prisma.slackIntegration.deleteMany({ where: { userId } });
    return res.json({ ok: true, connected: false });
  } catch (err) {
    return next(err);
  }
});

export const slackRouter = slackRoutes;
