import { engineStatus } from './engineStatus';
import { Router } from 'express';
import { emailsRouter } from './emails';
import { sendersRouter } from './senders';
import { queueRouter } from './queueRoutes';
import { requireAuth, requireQueueOperator } from '../../auth/authMiddleware';
import { authRoutes } from '../../auth/authRoutes';
import { slackRoutes } from '../../slack/slackRoutes';

export const apiRouter = Router();

apiRouter.use('/emails', requireAuth, emailsRouter);
apiRouter.use('/senders', requireAuth, sendersRouter);
apiRouter.get('/engine/status', requireAuth, engineStatus);
apiRouter.use('/queue', requireAuth, requireQueueOperator, queueRouter);
apiRouter.use('/auth', authRoutes);
apiRouter.use('/slack', slackRoutes);

export { emailsRouter, sendersRouter, queueRouter, authRoutes, slackRoutes };
