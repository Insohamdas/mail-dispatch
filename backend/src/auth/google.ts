import { Router, Request, Response } from 'express';
import passport from 'passport';
import { Strategy as GoogleStrategy } from 'passport-google-oauth20';
import { prisma } from '../config/prisma';
import { env } from '../config/env';
import { signJwt, setAuthCookie, clearAuthCookie } from './jwt';

export const authRouter = Router();

if (env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET && env.GOOGLE_CLIENT_ID !== 'your-google-client-id') {
  passport.use(
    new GoogleStrategy(
      {
        clientID: env.GOOGLE_CLIENT_ID,
        clientSecret: env.GOOGLE_CLIENT_SECRET,
        callbackURL: env.GOOGLE_CALLBACK_URL,
      },
      async (_accessToken: string, _refreshToken: string, profile: any, done: (err: any, user?: any) => void) => {
        try {
          const email = profile.emails?.[0]?.value || `${profile.id}@google.com`;
          const name = profile.displayName || 'Google User';
          const avatarUrl = profile.photos?.[0]?.value || null;

          const user = await prisma.user.upsert({
            where: { googleId: profile.id },
            update: { name, avatarUrl },
            create: {
              googleId: profile.id,
              email,
              name,
              avatarUrl,
            },
          });

          done(null, user);
        } catch (err) {
          done(err as Error, undefined);
        }
      }
    )
  );
}

authRouter.get(
  '/google',
  passport.authenticate('google', {
    scope: ['profile', 'email'],
    session: false,
  })
);

authRouter.get(
  '/google/callback',
  passport.authenticate('google', { session: false, failureRedirect: `${env.FRONTEND_URL}/login?error=auth_failed` }),
  (req: Request, res: Response) => {
    const user = (req as any).user;
    const token = signJwt({
      id: user.id,
      email: user.email,
      name: user.name,
    });

    setAuthCookie(res, token);
    return res.redirect(`${env.FRONTEND_URL}/dashboard`);
  }
);

authRouter.post('/dev-login', async (req: Request, res: Response) => {
  const { email, name } = req.body;
  const userEmail = email || 'demo-admin@reachinbox.ai';
  const userName = name || 'Demo Engineer';

  const user = await prisma.user.upsert({
    where: { email: userEmail },
    update: { name: userName },
    create: {
      googleId: `dev_${Date.now()}`,
      email: userEmail,
      name: userName,
      avatarUrl: `https://api.dicebear.com/7.x/bottts/svg?seed=${userEmail}`,
    },
  });

  const token = signJwt({
    id: user.id,
    email: user.email,
    name: user.name,
  });

  setAuthCookie(res, token);
  return res.json({ success: true, user, token });
});

authRouter.get('/me', async (req: Request, res: Response) => {
  const token = req.cookies?.reachinbox_token || req.headers.authorization?.replace(/^Bearer\s+/, '');
  if (!token) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  const { verifyJwt } = await import('./jwt');
  const payload = verifyJwt(token);
  if (!payload) {
    return res.status(401).json({ error: 'Invalid or expired token' });
  }

  const user = await prisma.user.findUnique({
    where: { id: payload.id },
    include: {
      slackIntegration: {
        select: { channelName: true, teamName: true },
      },
    },
  });

  if (!user) {
    return res.status(404).json({ error: 'User not found' });
  }

  return res.json({ user });
});

authRouter.post('/logout', (_req: Request, res: Response) => {
  clearAuthCookie(res);
  return res.json({ success: true, message: 'Logged out successfully' });
});
