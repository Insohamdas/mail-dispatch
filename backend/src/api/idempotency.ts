import { Request, Response, NextFunction } from 'express';
import { redisClient } from '../config/redis';

/**
 * Idempotency middleware for mutation endpoints.
 * Caches responses in Redis for 24 hours under key idem:{userId}:{key}.
 */
export async function idempotencyMiddleware(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<any> {
  const idempotencyKey = req.headers['idempotency-key'] as string | undefined;

  if (!idempotencyKey || idempotencyKey.trim().length === 0) {
    return next();
  }

  const userId = (req as any).user?.id || 'anonymous';
  const redisKey = `idem:${userId}:${idempotencyKey.trim()}`;

  try {
    const cached = await redisClient.get(redisKey);

    if (cached === 'PROCESSING') {
      return res.status(409).json({
        error: 'Conflict: A request with this Idempotency-Key is currently being processed.',
      });
    }

    if (cached) {
      try {
        const parsed = JSON.parse(cached);
        const statusCode = parsed.statusCode || 200;
        return res.status(statusCode).json(parsed.body !== undefined ? parsed.body : parsed);
      } catch {}
    }

    await redisClient.set(redisKey, 'PROCESSING', 'EX', 120);

    const originalJson = res.json.bind(res);
    res.json = (body: any) => {
      const statusCode = res.statusCode || 200;
      if (statusCode >= 200 && statusCode < 400) {
        const payload = JSON.stringify({ statusCode, body });
        redisClient.set(redisKey, payload, 'EX', 86400).catch(() => {});
      } else {
        redisClient.del(redisKey).catch(() => {});
      }
      return originalJson(body);
    };

    next();
  } catch {
    next();
  }
}
