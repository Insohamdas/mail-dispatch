import jwt from 'jsonwebtoken';
import { Response } from 'express';
import { env } from '../config/env';

export interface UserPayload {
  id: string;
  email: string;
  name: string;
}

export function signJwt(payload: UserPayload): string {
  return jwt.sign(payload, env.JWT_SECRET, { expiresIn: '7d' });
}

export function verifyJwt(token: string): UserPayload | null {
  try {
    return jwt.verify(token, env.JWT_SECRET) as UserPayload;
  } catch (err) {
    return null;
  }
}

export function setAuthCookie(res: Response, token: string) {
  res.cookie('reachinbox_token', token, {
    httpOnly: true,
    secure: env.NODE_ENV === 'production',
    sameSite: env.NODE_ENV === 'production' ? 'none' : 'lax',
    maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
    path: '/',
  });
}

export function clearAuthCookie(res: Response) {
  res.clearCookie('reachinbox_token', {
    httpOnly: true,
    secure: env.NODE_ENV === 'production',
    sameSite: env.NODE_ENV === 'production' ? 'none' : 'lax',
    path: '/',
  });
}

