import { prisma } from '../config/prisma';
import { getSenderHourlyUsage, getNextHourStartMs } from '../rateLimiter';

export interface SenderQuota {
  id: string;
  email: string;
  displayName: string;
  used: number;
  limit: number;
  minDelayMs: number;
  resetsAt: string;
}

export async function getSenderQuotas(): Promise<SenderQuota[]> {
  const senders = await prisma.sender.findMany({
    where: { isActive: true },
    orderBy: { displayName: 'asc' },
  });

  const now = new Date();
  const resetsAt = new Date(getNextHourStartMs(now)).toISOString();

  const quotas = await Promise.all(
    senders.map(async (sender) => {
      const used = await getSenderHourlyUsage(sender.id, now);
      return {
        id: sender.id,
        email: sender.email,
        displayName: sender.displayName,
        used,
        limit: sender.hourlyLimit,
        minDelayMs: sender.minDelayMs,
        resetsAt,
      };
    })
  );

  return quotas;
}

export const getLiveSenderQuotas = getSenderQuotas;
