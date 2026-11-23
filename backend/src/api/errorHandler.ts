import { Request, Response, NextFunction } from 'express';

export function errorHandler(
  err: any,
  _req: Request,
  res: Response,
  _next: NextFunction
) {
  console.error('💥 Unhandled API Error:', err);

  const statusCode = err.statusCode || (err.name === 'ZodError' ? 400 : 500);
  const message = err.message || 'Internal Server Error';

  return res.status(statusCode).json({
    error: message,
    details: err.issues || err.errors || undefined,
  });
}

