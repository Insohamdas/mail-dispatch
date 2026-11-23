import crypto from 'crypto';
import { Router, Request, Response } from 'express';
import { env } from '../config/env';
import { redisClient } from '../config/redis';
import { prisma } from '../config/prisma';
import { signAuthToken, setAuthCookie, clearAuthCookie } from './jwt';
import { requireAuth } from './authMiddleware';

export const authRoutes = Router();

authRoutes.get('/google', async (_req: Request, res: Response) => {
  const state = crypto.randomBytes(32).toString('hex');
  await redisClient.set(`oauth_state:google:${state}`, '1', 'EX', 600);

  const params = new URLSearchParams({
    client_id: env.GOOGLE_CLIENT_ID,
    redirect_uri: env.GOOGLE_CALLBACK_URL,
    response_type: 'code',
    scope: 'openid email profile',
    state,
    prompt: 'select_account',
  });

  return res.redirect(`https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`);
});

authRoutes.get('/google/callback', async (req: Request, res: Response) => {
  const { code, state, error } = req.query;

  if (error || !code || !state) {
    return res.redirect(`${env.FRONTEND_URL}/login?error=auth_failed`);
  }

  const stateKey = `oauth_state:google:${state}`;
  const validState = await redisClient.get(stateKey);

  if (!validState) {
    return res.redirect(`${env.FRONTEND_URL}/login?error=invalid_state`);
  }

  await redisClient.del(stateKey);

  try {
    const tokenResponse = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code: code as string,
        client_id: env.GOOGLE_CLIENT_ID,
        client_secret: env.GOOGLE_CLIENT_SECRET,
        redirect_uri: env.GOOGLE_CALLBACK_URL,
        grant_type: 'authorization_code',
      }),
    });

    const tokenData = await tokenResponse.json();

    if (!tokenResponse.ok || !tokenData.access_token) {
      console.error('Google token exchange error:', tokenData);
      return res.redirect(`${env.FRONTEND_URL}/login?error=token_exchange_failed`);
    }

    const userInfoResponse = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
      headers: { Authorization: `Bearer ${tokenData.access_token}` },
    });

    const profile = await userInfoResponse.json();

    if (!profile.sub || !profile.email) {
      return res.redirect(`${env.FRONTEND_URL}/login?error=profile_fetch_failed`);
    }

    const user = await prisma.user.upsert({
      where: { googleId: profile.sub },
      update: {
        email: profile.email,
        name: profile.name || profile.email.split('@')[0],
        avatarUrl: profile.picture || null,
      },
      create: {
        googleId: profile.sub,
        email: profile.email,
        name: profile.name || profile.email.split('@')[0],
        avatarUrl: profile.picture || null,
      },
    });

    const token = signAuthToken({ userId: user.id, email: user.email });
    setAuthCookie(res, token);
    return res.redirect(`${env.FRONTEND_URL}/dashboard`);
  } catch (err: any) {
    console.error('Google OAuth callback exception:', err);
    return res.redirect(`${env.FRONTEND_URL}/login?error=auth_exception`);
  }
});

authRoutes.get('/me', requireAuth, (req: Request, res: Response) => {
  const user = (req as any).user;
  return res.json({
    user: {
      id: user.id,
      email: user.email,
      name: user.name,
      avatarUrl: user.avatarUrl,
    },
  });
});

authRoutes.post('/logout', (_req: Request, res: Response) => {
  clearAuthCookie(res);
  return res.json({ ok: true });
});

// Dev login route for testing environments
authRoutes.post('/dev-login', async (req: Request, res: Response) => {
  const { email, name } = req.body;
  const userEmail = email || 'dev@reachinbox.local';
  const userName = name || 'ReachInbox Dev User';

  const user = await prisma.user.upsert({
    where: { email: userEmail },
    update: { name: userName },
    create: {
      googleId: `dev_${Date.now()}`,
      email: userEmail,
      name: userName,
      avatarUrl: null,
    },
  });

  const token = signAuthToken({ userId: user.id, email: user.email });
  setAuthCookie(res, token);
  return res.json({ success: true, user, token });
});

export const authRouter = authRoutes;
