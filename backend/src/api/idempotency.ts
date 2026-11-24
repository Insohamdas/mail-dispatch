import { randomUUID } from 'node:crypto';
import { Request, Response, NextFunction } from 'express';
import { redisClient } from '../config/redis';

const finishRequest = `
if redis.call('GET', KEYS[1]) ~= ARGV[1] then return 0 end
if ARGV[2] == '' then return redis.call('DEL', KEYS[1]) end
return redis.call('SET', KEYS[1], ARGV[2], 'EX', 86400)
`;

export async function idempotencyMiddleware(req: Request, res: Response, next: NextFunction) {
  const key = req.get('Idempotency-Key')?.trim();
  if (!key) return next();
  if (key.length > 128) return res.status(400).json({ error: 'Idempotency-Key is too long' });

  const redisKey = `idem:${(req.user as { id: string }).id}:${key}`;
  const lease = `PROCESSING:${randomUUID()}`;

  try {
    const acquired = await redisClient.set(redisKey, lease, 'EX', 120, 'NX');
    if (!acquired) {
      const cached = await redisClient.get(redisKey);
      if (!cached || cached.startsWith('PROCESSING')) {
        return res.status(409).json({ error: 'A request with this Idempotency-Key is being processed' });
      }
      const { statusCode, body } = JSON.parse(cached);
      return res.status(statusCode).json(body);
    }

    const sendJson = res.json.bind(res);
    res.json = (body) => {
      const statusCode = res.statusCode;
      const result = statusCode >= 200 && statusCode < 300 ? JSON.stringify({ statusCode, body }) : '';
      void redisClient.eval(finishRequest, 1, redisKey, lease, result)
        .catch(() => console.error('Unable to finalize scheduling idempotency key'))
        .finally(() => sendJson(body));
      return res;
    };
    return next();
  } catch {
    return res.status(503).json({ error: 'Scheduling idempotency is temporarily unavailable' });
  }
}
