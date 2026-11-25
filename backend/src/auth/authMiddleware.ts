import { Request, Response, NextFunction } from 'express';
import { verifyAuthToken, AUTH_COOKIE_NAME, LEGACY_AUTH_COOKIE_NAME } from './jwt';
import { env } from '../config/env';
import { prisma } from '../config/prisma';

export async function requireAuth(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<any> {
  const token =
    req.cookies?.[AUTH_COOKIE_NAME] ||
    req.cookies?.[LEGACY_AUTH_COOKIE_NAME] ||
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

const queueOperators = new Set(
  env.QUEUE_OPERATOR_EMAILS.split(',').map((email) => email.trim().toLowerCase()).filter(Boolean)
);

export function isQueueOperator(email: string) {
  return queueOperators.has(email.toLowerCase());
}

export function requireQueueOperator(req: Request, res: Response, next: NextFunction) {
  const user = req.user as { email?: string } | undefined;
  if (!user?.email || !isQueueOperator(user.email)) {
    return res.status(403).json({ error: 'Queue operator access is required' });
  }
  return next();
}
