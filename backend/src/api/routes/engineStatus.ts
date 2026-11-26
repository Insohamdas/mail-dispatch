import { isQueueOperator } from '../../auth/authMiddleware';
import { Request, Response, NextFunction } from 'express';
import { redisClient } from '../../config/redis';
import { lastRecoveryKey } from '../../queue/bootReconciler';
import { emailQueue } from '../../queue/emailQueue';

export async function engineStatus(req: Request, res: Response, next: NextFunction) {
  try {
    const operator = isQueueOperator((req.user as { email: string }).email);
    const [workers, paused, counts, recovery] = await Promise.all([
      emailQueue.getWorkers(),
      emailQueue.isPaused(),
      operator ? emailQueue.getJobCounts('active', 'waiting', 'delayed', 'completed', 'failed', 'paused') : {},
      operator ? redisClient.get(lastRecoveryKey) : null,
    ]);
    // BullMQ returns a placeholder client when Redis cannot list connections.
    const workerCount = workers.every(worker => worker.id != null) ? workers.length : null;
    res.set('Cache-Control', 'no-store').json({ workerCount, paused, counts, recovery: recovery ? JSON.parse(recovery) : null, checkedAt: new Date() });
  } catch (error) {
    next(error);
  }
}
