import fs from 'fs';
import path from 'path';
import { redisClient } from '../config/redis';

const reserveSlotAndQuotaLua = fs.readFileSync(
  path.resolve(__dirname, 'reserveSlotAndQuota.lua'),
  'utf-8'
);

const refundQuotaLua = fs.readFileSync(
  path.resolve(__dirname, 'refundQuota.lua'),
  'utf-8'
);

export function getHourWindow(date: Date = new Date()): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  const h = String(date.getUTCHours()).padStart(2, '0');
  return `${y}-${m}-${d}-${h}`;
}

export function getNextHourStartMs(date: Date = new Date()): number {
  const d = new Date(date);
  d.setUTCHours(d.getUTCHours() + 1, 0, 0, 0);
  return d.getTime();
}

export interface ReserveParams {
  senderId: string;
  nowMs?: number;
  hourlyLimit: number;
  minDelayMs: number;
}

export interface ReserveResult {
  status: 'OK' | 'WAIT' | 'HOUR_FULL';
  nextTs: number;
  count: number;
}

export async function reserveSlotAndQuota(params: ReserveParams): Promise<ReserveResult> {
  const nowMs = params.nowMs ?? Date.now();
  const nowDate = new Date(nowMs);
  const hourWindow = getHourWindow(nowDate);
  const nextHourStartMs = getNextHourStartMs(nowDate);

  const quotaKey = `rl:${params.senderId}:${hourWindow}`;
  const nextSendKey = `next_send:${params.senderId}`;
  const quotaTtlSec = 3900;

  const result = (await redisClient.eval(
    reserveSlotAndQuotaLua,
    2,
    quotaKey,
    nextSendKey,
    nowMs,
    params.hourlyLimit,
    params.minDelayMs,
    nextHourStartMs,
    quotaTtlSec
  )) as [string, number, number];

  return {
    status: result[0] as 'OK' | 'WAIT' | 'HOUR_FULL',
    nextTs: Number(result[1]),
    count: Number(result[2]),
  };
}

export async function refundQuota(senderId: string, hourWindow: string): Promise<number> {
  const quotaKey = `rl:${senderId}:${hourWindow}`;
  const res = await redisClient.eval(refundQuotaLua, 1, quotaKey);
  return Number(res);
}

export async function getSenderHourlyUsage(senderId: string, date: Date = new Date()): Promise<number> {
  const hourWindow = getHourWindow(date);
  const quotaKey = `rl:${senderId}:${hourWindow}`;
  const raw = await redisClient.get(quotaKey);
  return raw ? parseInt(raw, 10) : 0;
}
