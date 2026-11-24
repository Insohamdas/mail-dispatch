import { Router, Request, Response, NextFunction } from 'express';
import { createBullBoard } from '@bull-board/api';
import { BullMQAdapter } from '@bull-board/api/bullMQAdapter';
import { ExpressAdapter } from '@bull-board/express';
import { env } from '../config/env';
import { emailQueue } from './emailQueue';
import { renderQueueDashboardHtml } from './queueDashboardHtml';

const serverAdapter = new ExpressAdapter();
serverAdapter.setBasePath('/admin/queues');

createBullBoard({
  queues: [new BullMQAdapter(emailQueue as any, { readOnlyMode: true }) as any],
  serverAdapter: serverAdapter,
  options: {
    uiConfig: {
      boardTitle: 'Mail Dispatch Engine',
      boardLogo: {
        path: new URL('/dispatch.svg', env.FRONTEND_URL).href,
        width: 140,
        height: 32,
      },
      favIcon: {
        default: new URL('/favicon.svg', env.FRONTEND_URL).href,
        alternative: new URL('/favicon.svg', env.FRONTEND_URL).href,
      },
      miscLinks: [
        { text: '← Back to Mail Dispatch', url: new URL('/dashboard', env.FRONTEND_URL).href },
      ],
    },
  },
});

export const rawBullBoardRouter = serverAdapter.getRouter();

export const bullBoardRouter = Router();

bullBoardRouter.use((req: Request, res: Response, next: NextFunction) => {
  if (req.query.raw === 'true' || req.path.startsWith('/static') || req.path.startsWith('/api')) {
    return rawBullBoardRouter(req, res, next);
  }

  if (req.method === 'GET' && (req.path === '/' || req.path === '')) {
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    return res.send(renderQueueDashboardHtml());
  }

  return rawBullBoardRouter(req, res, next);
});
