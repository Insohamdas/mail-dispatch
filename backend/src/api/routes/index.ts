import { Router } from 'express';
import { emailsRouter } from './emails';
import { sendersRouter } from './senders';
import { requireAuth } from '../../auth/authMiddleware';
import { authRouter } from '../../auth/google';
import { slackRouter } from '../../slack/slackAuth';
import { aiRouter } from '../../ai/autocomplete';

export const apiRouter = Router();

apiRouter.use('/emails', requireAuth, emailsRouter);
apiRouter.use('/senders', requireAuth, sendersRouter);
apiRouter.use('/auth', authRouter);
apiRouter.use('/slack', slackRouter);
apiRouter.use('/ai', aiRouter);

export { emailsRouter, sendersRouter };
