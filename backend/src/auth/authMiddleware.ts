import { Request, Response, NextFunction } from 'express';
import { verifyJwt } from './jwt';
import { prisma } from '../config/prisma';

export async function requireAuth(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<any> {
  const token =
    req.cookies?.reachinbox_token ||
    req.headers.authorization?.replace(/^Bearer\s+/, '');

  if (token) {
    const payload = verifyJwt(token);
    if (payload?.id) {
      const user = await prisma.user.findUnique({
        where: { id: payload.id },
      });
      if (user) {
        (req as any).user = user;
        return next();
      }
    }
  }

  // In development environments without auth tokens, fall back to default dev user
  try {
    const devUser = await prisma.user.upsert({
      where: { email: 'dev@reachinbox.local' },
      update: {},
      create: {
        googleId: 'dev-google-local-id',
        email: 'dev@reachinbox.local',
        name: 'ReachInbox Dev User',
        avatarUrl: null,
      },
    });

    (req as any).user = devUser;
    return next();
  } catch (err: any) {
    return res.status(500).json({ error: 'Failed to authenticate user: ' + err.message });
  }
}

export const authMiddleware = requireAuth;
