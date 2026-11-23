import { Router } from 'express';
import { emailsRouter } from './emails';
import { sendersRouter } from './senders';
import { requireAuth } from '../../auth/authMiddleware';
import { authRoutes } from '../../auth/authRoutes';
import { slackRoutes } from '../../slack/slackRoutes';
import { aiRouter } from '../../ai/autocomplete';

export const apiRouter = Router();

apiRouter.use('/emails', requireAuth, emailsRouter);
apiRouter.use('/senders', requireAuth, sendersRouter);
apiRouter.use('/auth', authRoutes);
apiRouter.use('/slack', slackRoutes);
apiRouter.use('/ai', aiRouter);

export { emailsRouter, sendersRouter, authRoutes, slackRoutes };
