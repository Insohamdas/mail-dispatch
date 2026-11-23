import { Request, Response, NextFunction } from 'express';
import { verifyAuthToken, AUTH_COOKIE_NAME } from './jwt';
import { prisma } from '../config/prisma';

export async function requireAuth(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<any> {
  const token =
    req.cookies?.[AUTH_COOKIE_NAME] ||
    req.headers.authorization?.replace(/^Bearer\s+/, '');

  if (!token) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  const payload = verifyAuthToken(token);
  if (!payload?.userId) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  const user = await prisma.user.findUnique({
    where: { id: payload.userId },
    select: {
      id: true,
      email: true,
      name: true,
      avatarUrl: true,
      googleId: true,
    },
  });

  if (!user) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  (req as any).user = user;
  return next();
}

export const authMiddleware = requireAuth;
