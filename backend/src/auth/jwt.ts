import jwt from 'jsonwebtoken';
import { Response } from 'express';
import { env } from '../config/env';

export const AUTH_COOKIE_NAME = 'mail_dispatch_token';
export const LEGACY_AUTH_COOKIE_NAME = 'reachinbox_token';

export interface AuthTokenPayload {
  userId: string;
  email: string;
}

export function signAuthToken(payload: AuthTokenPayload): string {
  return jwt.sign(payload, env.JWT_SECRET, { expiresIn: '7d' });
}

export function verifyAuthToken(token: string): AuthTokenPayload | null {
  try {
    return jwt.verify(token, env.JWT_SECRET) as AuthTokenPayload;
  } catch {
    return null;
  }
}

function authCookieOptions() {
  const crossSite = env.NODE_ENV === 'production';
  return {
    httpOnly: true,
    secure: crossSite,
    sameSite: crossSite ? ('none' as const) : ('lax' as const),
    path: '/',
  };
}

export function setAuthCookie(res: Response, token: string): void {
  res.cookie(AUTH_COOKIE_NAME, token, {
    ...authCookieOptions(),
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });
}

export function clearAuthCookie(res: Response): void {
  const options = authCookieOptions();
  res.clearCookie(AUTH_COOKIE_NAME, options);
  res.clearCookie(LEGACY_AUTH_COOKIE_NAME, options);
}

export const signJwt = (payload: { id: string; email: string; name?: string }) =>
  signAuthToken({ userId: payload.id, email: payload.email });

export const verifyJwt = (token: string) => {
  const verified = verifyAuthToken(token);
  return verified ? { id: verified.userId, email: verified.email, name: '' } : null;
};
