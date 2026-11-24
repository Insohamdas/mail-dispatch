import { Request, Response, NextFunction } from 'express';
import { ZodError } from 'zod';

export function errorHandler(err: unknown, _req: Request, res: Response, next: NextFunction) {
  if (res.headersSent) return next(err);
  if (err instanceof ZodError) {
    return res.status(400).json({ error: 'Invalid request', details: err.issues });
  }

  const failure = err as { status?: number; statusCode?: number } | null;
  const status = failure?.statusCode ?? failure?.status;
  if (status === 413) {
    return res.status(413).json({ error: 'Request body is too large' });
  }
  if (status === 400) {
    return res.status(400).json({ error: 'Invalid request body' });
  }

  console.error('Unhandled API error:', err instanceof Error ? err.stack : String(err));
  return res.status(500).json({ error: 'Internal server error' });
}
