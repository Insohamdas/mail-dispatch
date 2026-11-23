import { Router, Request, Response, NextFunction } from 'express';
import { prisma } from '../../config/prisma';
import { getSenderQuotas } from '../../services/quotaService';

export const sendersRouter = Router();

sendersRouter.get('/quotas', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const quotas = await getSenderQuotas();
    return res.json({ quotas });
  } catch (err) {
    next(err);
  }
});

sendersRouter.get('/', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const senders = await prisma.sender.findMany({
      where: { isActive: true },
      orderBy: { displayName: 'asc' },
      select: {
        id: true,
        displayName: true,
        email: true,
        smtpHost: true,
        hourlyLimit: true,
        minDelayMs: true,
      },
    });
    return res.json({ senders });
  } catch (err) {
    next(err);
  }
});
