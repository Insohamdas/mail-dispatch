# ReachInbox Email Job Scheduler — Engineering Specification (SPEC.md)

## 1. Objective & Vision
Build a production-grade, crash-resilient full-stack Email Job Scheduler with a Next.js 15 dashboard, Express TypeScript API, BullMQ v5 + Redis delayed job engine, PostgreSQL (Prisma), Elasticsearch full-text search, Ethereal SMTP (connection pooled per sender), Bull Board live queue monitoring, Google OAuth login, and real-time Slack OAuth v2 rate-limit notifications.

---

## 2. System Architecture & Topology

```text
                                  ┌───────────────────────────┐
                                  │   Next.js 15 Dashboard    │
                                  │  (Tailwind + shadcn/ui +  │
                                  │   TanStack Query + Auth)  │
                                  └─────────────┬─────────────┘
                                                │ HTTPS / REST (JWT Cookie)
                                                ▼
┌─────────────────────┐           ┌───────────────────────────┐           ┌──────────────────────┐
│    Google OAuth     │◄─────────►│   Express.js API Server   │◄─────────►│    Slack OAuth v2    │
│ (User Login/Session)│           │ (Zod + Bull Board UI at   │           │  (incoming-webhook)  │
└─────────────────────┘           │       /admin/queues)      │           └──────────────────────┘
                                  └──┬──────────┬──────────┬──┘
             1. Transactional Write  │          │          │ 3. Async Bulk Index
             (Campaign + Emails)     │          │          │    & Instant Search
                                     ▼          │          ▼
                          ┌──────────────────┐  │  ┌──────────────────┐
                          │   PostgreSQL 16  │  │  │ Elasticsearch 8  │
                          │ (Source of Truth │  │  │ (Full-text Index │
                          │  & Idempotency)  │  │  │  on Email Logs)  │
                          └────────▲─────────┘  │  └────────▲─────────┘
                                   │            │ 2. addBulk()      │
                       Boot        │            ▼ (jobId=email:{id})│
                    Reconciler     │  ┌──────────────────────────┐  │
                                   │  │    Redis 7 (AOF On)      │  │
                                   │  │ • BullMQ Delayed Queue   │  │
                                   │  │ • Hourly Quota Counters  │  │
                                   │  │ • Next-Send Pointers     │  │
                                   │  │ • Slack Alert Dedup Lock │  │
                                   │  └────────────┬─────────────┘  │
                                   │               │ Job Due        │
                                   │               ▼                │
                                   │  ┌──────────────────────────┐  │
                                   ├──┤    BullMQ v5 Worker      ├──┘
                                   │  │  (Configurable Concur.)  │  Update Status
                                   │  └─────┬──────────────┬─────┘  (Non-blocking)
                                   │        │              │
                        Hour Full  │        │ Quota OK     │ Hour Full (1st hit)
                     (Update DB +  │        ▼              ▼
                     moveToDelayed)│  ┌───────────┐  ┌───────────────┐
                                   └──┤  Pooled   │  │ Slack Webhook │
                                      │ Nodemailer│  │ (Live Alert)  │
                                      └─────┬─────┘  └───────────────┘
                                            ▼
                                     [Ethereal SMTP]
```

---

## 3. Non-Negotiable Engineering Guardrails

1. **ZERO CRON JOBS:** Never install or use `node-cron`, `cron`, `agenda`, `setInterval` timers, or OS cron. All job scheduling MUST rely on BullMQ v5 delayed jobs (`delay = scheduledAt - now`) and `job.moveToDelayed(targetTs, token)`.
2. **BULLMQ V5 CONVENTIONS ONLY:** Do NOT use deprecated `QueueScheduler` (removed in BullMQ v2+). Use standard `Worker` instances with `(job, token)` and throw `new DelayedError()` from `bullmq` after calling `await job.moveToDelayed(ts, token)`.
3. **ATOMIC STACK IDEMPOTENCY:**
   - Deterministic BullMQ `jobId = "email:" + email.id`.
   - PostgreSQL `@@unique([campaignId, recipient])` constraint.
   - Atomic SQL claim: `UPDATE "Email" SET status = 'SENDING', "processingStartedAt" = NOW() WHERE id = $1 AND status IN ('SCHEDULED', 'RATE_LIMITED')`.
4. **PERSISTENT REDIS ENGINE:** Redis MUST run with `--appendonly yes --appendfsync everysec` backed by a Docker volume to withstand container restarts without losing delayed jobs.
5. **ATOMIC REDIS LUA RATE LIMITING:** Hourly caps and per-sender delays MUST be calculated atomically in Redis via Lua scripting to prevent race conditions across parallel workers.
6. **LIVE SLACK OAUTH INTEGRATION:** Implement real Slack OAuth v2 (`incoming-webhook` scope). Deduplicate alert triggers to **at most 1 notification per sender per hour** via Redis `SET ... NX`. Silently no-op if Slack is unlinked; resume alerts immediately upon connection without requiring a server restart.
7. **HIGH-THROUGHPUT BULK INGESTION:** Handle 1,000+ recipient uploads per request using chunked `prisma.email.createMany()`, `emailQueue.addBulk()`, and non-blocking `esClient.bulk()`.

---

## 4. Technology Stack & Project Structure

| Layer | Technology Choice | Function |
| :--- | :--- | :--- |
| **Frontend** | Next.js 15 (App Router), Tailwind CSS, shadcn/ui, TanStack Query, PapaParse | Reactive dashboard, live quota meters, CSV lead parsing, search UI |
| **Backend API** | TypeScript, Express.js, Zod, Passport.js (Google OAuth) | Request validation, authentication, route handling |
| **Queue Engine** | BullMQ 5.x, ioredis, `@bull-board/express` | Delayed job queue, concurrency control, visual queue dashboard |
| **Database & ORM** | PostgreSQL 16, Prisma ORM | Relational source of truth, atomic status updates |
| **Full-text Search** | Elasticsearch 8 (single-node local) | Instant full-text indexing & search across email logs |
| **SMTP Delivery** | Nodemailer (pooled per sender), Ethereal SMTP | High-throughput fake SMTP sending with preview URL extraction |
| **Alerting** | Slack Webhooks API (OAuth v2) | Real-time rate-limit alerts with deduplication |

```text
reachinbox-scheduler/
├── docker-compose.yml        # Postgres 16, Redis 7 (AOF), Elasticsearch 8
├── .env.example
├── SPEC.md
├── README.md
├── backend/
│   ├── prisma/
│   │   ├── schema.prisma
│   │   └── seed.ts           # Automatic seeding of 3 Ethereal SMTP accounts
│   ├── src/
│   │   ├── config/           # env (Zod validated), redis, prisma, elasticsearch
│   │   ├── lua/              # reserveSlotAndQuota.lua, refundQuota.lua
│   │   ├── queues/           # emailQueue.ts, bullBoard.ts
│   │   ├── workers/          # emailWorker.ts, bootReconciler.ts, smtpPool.ts
│   │   ├── services/         # scheduleService.ts, slackService.ts, searchService.ts
│   │   ├── routes/           # auth.ts, slack.ts, emails.ts, senders.ts
│   │   ├── middleware/       # authMiddleware.ts, errorHandler.ts
│   │   ├── index.ts          # Express API server entrypoint
│   │   └── worker.ts         # Standalone BullMQ worker process entrypoint
│   └── scripts/
│       └── chaos-test.ts     # Chaos test: 1,000 emails, process kill -9, zero loss assertion
└── frontend/
    └── src/
        ├── app/              # /login, /dashboard
        ├── components/       # Header, ComposeModal, EmailTable, SearchBar, QuotaBars, SlackConnectBtn
        └── lib/              # api.ts, types.ts, csvParser.ts
```

---

## 5. Low-Level Design & Schemas

### 5.1 Prisma Schema (`backend/prisma/schema.prisma`)

```prisma
datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}

generator client {
  provider = "prisma-client-js"
}

enum EmailStatus {
  SCHEDULED
  RATE_LIMITED
  SENDING
  SENT
  FAILED
}

model User {
  id               String            @id @default(cuid())
  googleId         String            @unique
  email            String            @unique
  name             String
  avatarUrl        String?
  createdAt        DateTime          @default(now())
  campaigns        Campaign[]
  slackIntegration SlackIntegration?
}

model SlackIntegration {
  id          String   @id @default(cuid())
  userId      String   @unique
  user        User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  teamId      String
  teamName    String
  channelName String
  webhookUrl  String
  accessToken String
  connectedAt DateTime @default(now())
}

model Sender {
  id           String   @id @default(cuid())
  email        String   @unique
  displayName  String
  smtpHost     String   @default("smtp.ethereal.email")
  smtpPort     Int      @default(587)
  smtpUser     String
  smtpPass     String
  hourlyLimit  Int      @default(50)
  minDelayMs   Int      @default(2000)
  isActive     Boolean  @default(true)
  emails       Email[]
}

model Campaign {
  id             String   @id @default(cuid())
  userId         String
  user           User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  subject        String
  bodyTemplate   String
  startTime      DateTime
  delayBetweenMs Int
  hourlyLimit    Int
  totalLeads     Int
  createdAt      DateTime @default(now())
  emails         Email[]
}

model Email {
  id                  String      @id @default(cuid())
  campaignId          String
  campaign            Campaign    @relation(fields: [campaignId], references: [id], onDelete: Cascade)
  senderId            String
  sender              Sender      @relation(fields: [senderId], references: [id])
  recipient           String
  subject             String
  body                String
  status              EmailStatus @default(SCHEDULED)
  scheduledAt         DateTime
  processingStartedAt DateTime?
  sentAt              DateTime?
  messageId           String?
  previewUrl          String?
  errorMessage        String?
  createdAt           DateTime    @default(now())
  updatedAt           DateTime    @updatedAt

  @@unique([campaignId, recipient])
  @@index([status, scheduledAt])
  @@index([senderId, status])
}
```

---

### 5.2 Atomic Redis Lua Script (`backend/src/lua/reserveSlotAndQuota.lua`)

```lua
-- KEYS[1] = rl:{senderId}:{hourWindow}
-- KEYS[2] = next_send:{senderId}
-- ARGV[1] = nowMs (number)
-- ARGV[2] = hourlyLimit (number)
-- ARGV[3] = minDelayMs (number)
-- ARGV[4] = nextHourStartMs (number)
-- ARGV[5] = quotaTtlSec (number)

local nowMs           = tonumber(ARGV[1])
local hourlyLimit     = tonumber(ARGV[2])
local minDelayMs      = tonumber(ARGV[3])
local nextHourStartMs = tonumber(ARGV[4])
local quotaTtlSec     = tonumber(ARGV[5])

local currentCount = tonumber(redis.call('GET', KEYS[1]) or '0')
if currentCount >= hourlyLimit then
  return { 'HOUR_FULL', nextHourStartMs, currentCount }
end

local nextSendMs = tonumber(redis.call('GET', KEYS[2]) or '0')
local slotTs = math.max(nowMs, nextSendMs)

if slotTs >= nextHourStartMs then
  return { 'HOUR_FULL', nextHourStartMs, currentCount }
end

if slotTs > nowMs + 250 then
  return { 'WAIT', slotTs, currentCount }
end

local newCount = redis.call('INCR', KEYS[1])
if newCount == 1 then
  redis.call('EXPIRE', KEYS[1], quotaTtlSec)
end

local newNextSend = slotTs + minDelayMs
redis.call('SET', KEYS[2], newNextSend, 'EX', 3600)

return { 'OK', newNextSend, newCount }
```

---

### 5.3 BullMQ Worker Lifecycle & Execution (`backend/src/workers/emailWorker.ts`)

```ts
import { Worker, DelayedError } from 'bullmq';
import { redisConnection } from '../config/redis';
import { prisma } from '../config/prisma';
import { reserveSlotAndQuota } from '../services/luaService';
import { sendEmailViaPool } from '../services/smtpPool';
import { notifyRateLimitHit } from '../services/slackService';
import { indexEmailStatus } from '../services/searchService';

export const emailWorker = new Worker(
  'emailQueue',
  async (job, token) => {
    const { emailId } = job.data;
    const email = await prisma.email.findUnique({
      where: { id: emailId },
      include: { sender: true, campaign: { include: { user: { include: { slackIntegration: true } } } } }
    });

    if (!email || email.status === 'SENT' || email.status === 'FAILED') {
      return;
    }

    const nowMs = Date.now();
    const currentHourStr = new Date().toISOString().substring(0, 13);
    const quotaKey = `rl:${email.senderId}:${currentHourStr}`;
    const nextSendKey = `next_send:${email.senderId}`;

    const effectiveLimit = Math.min(email.sender.hourlyLimit, email.campaign.hourlyLimit);
    const effectiveDelay = Math.max(email.sender.minDelayMs, email.campaign.delayBetweenMs);

    const nextHourStartMs = new Date().setUTCHours(new Date().getUTCHours() + 1, 0, 0, 0);

    const [resStatus, resTs] = await reserveSlotAndQuota({
      quotaKey,
      nextSendKey,
      nowMs,
      hourlyLimit: effectiveLimit,
      minDelayMs: effectiveDelay,
      nextHourStartMs,
      quotaTtlSec: 3900
    });

    if (resStatus === 'HOUR_FULL') {
      const jitter = Math.floor(Math.random() * 5000);
      const targetTs = Number(resTs) + jitter;

      await prisma.email.update({
        where: { id: emailId },
        data: { status: 'RATE_LIMITED', scheduledAt: new Date(targetTs) }
      });
      indexEmailStatus(emailId, 'RATE_LIMITED').catch(() => {});

      if (email.campaign.user.slackIntegration) {
        await notifyRateLimitHit({
          slack: email.campaign.user.slackIntegration,
          senderEmail: email.sender.email,
          hourStr: currentHourStr,
          limit: effectiveLimit
        }).catch(() => {});
      }

      await job.moveToDelayed(targetTs, token);
      throw new DelayedError();
    }

    if (resStatus === 'WAIT') {
      const jitter = Math.floor(Math.random() * 200);
      const targetTs = Number(resTs) + jitter;
      await job.moveToDelayed(targetTs, token);
      throw new DelayedError();
    }

    // Status: OK -> Claim row
    const claimed = await prisma.email.updateMany({
      where: { id: emailId, status: { in: ['SCHEDULED', 'RATE_LIMITED'] } },
      data: { status: 'SENDING', processingStartedAt: new Date() }
    });

    if (claimed.count === 0) {
      return;
    }

    try {
      const result = await sendEmailViaPool(email.sender, email.recipient, email.subject, email.body);

      await prisma.email.update({
        where: { id: emailId },
        data: {
          status: 'SENT',
          sentAt: new Date(),
          messageId: result.messageId,
          previewUrl: result.previewUrl
        }
      });
      indexEmailStatus(emailId, 'SENT', result.previewUrl).catch(() => {});
    } catch (err: any) {
      await prisma.email.update({
        where: { id: emailId },
        data: { status: 'FAILED', errorMessage: err.message || 'SMTP delivery failed' }
      });
      indexEmailStatus(emailId, 'FAILED').catch(() => {});
      throw err;
    }
  },
  {
    connection: redisConnection,
    concurrency: Number(process.env.WORKER_CONCURRENCY || 5),
    maxStartedAttempts: 500
  }
);
```

---

### 5.4 Boot Reconciler Specification (`backend/src/workers/bootReconciler.ts`)

Executes exactly once on process startup inside `worker.ts`:

1. Fetch all `Email` rows where `status IN ('SCHEDULED', 'RATE_LIMITED')`.
2. Check BullMQ job existence via `emailQueue.getJob("email:" + row.id)`.
3. If missing from BullMQ, re-enqueue:
   ```ts
   await emailQueue.add(
     'sendEmail',
     { emailId: row.id },
     {
       jobId: `email:${row.id}`,
       delay: Math.max(0, row.scheduledAt.getTime() - Date.now())
     }
   );
   ```
4. Find any orphaned `Email` rows stuck in `status = 'SENDING'` with `processingStartedAt < NOW() - 2 minutes` (indicating a server `SIGKILL` mid-send). Update their status to `FAILED` with `errorMessage = 'Interrupted by worker process crash'`, ensuring explicit at-most-once safety.

---

## 6. API Contracts

| Method | Endpoint | Authorization | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/auth/google` | Public | Initiates Google OAuth2 login flow |
| `GET` | `/api/auth/google/callback` | Public | Google OAuth callback; returns JWT in HTTP-only cookie |
| `GET` | `/api/auth/me` | Authenticated | Returns logged-in user profile & avatar |
| `POST` | `/api/auth/logout` | Authenticated | Clears user auth cookie |
| `GET` | `/api/slack/connect` | Authenticated | Redirects to Slack OAuth v2 authorize |
| `GET` | `/api/slack/callback` | Public | Handles Slack OAuth code exchange & stores webhook URL |
| `DELETE` | `/api/slack/disconnect` | Authenticated | Unlinks Slack integration without redeploy |
| `POST` | `/api/emails/schedule` | Authenticated | Schedules bulk email campaign (supports `Idempotency-Key`) |
| `GET` | `/api/emails?status=scheduled\|sent` | Authenticated | Returns paginated emails by status |
| `GET` | `/api/emails/search?q=...` | Authenticated | Queries Elasticsearch index; returns matching rows + `tookMs` |
| `POST` | `/api/emails/:id/retry` | Authenticated | Re-enqueues a `FAILED` email job |
| `GET` | `/api/senders/quotas` | Authenticated | Returns live Redis quota usage per active sender |
| `GET` | `/admin/queues` | Admin / Dev | Mounts Bull Board UI for queue monitoring |

---

## 7. Phased Implementation Roadmap

### Phase 1 — Infrastructure & Core Schemas
- Create `docker-compose.yml` with PostgreSQL 16, Redis 7 (AOF enabled), and Elasticsearch 8.
- Initialize `backend/` with Express + TypeScript + Zod.
- Configure Prisma schema and run initial migrations (`prisma migrate dev`).
- Implement `prisma/seed.ts` to automatically generate 3 Ethereal SMTP sender accounts via `nodemailer.createTestAccount()`.

### Phase 2 — Queue Engine & Atomic Limiter
- Configure `ioredis` and define BullMQ `emailQueue`.
- Load and test `reserveSlotAndQuota.lua` script.
- Mount `@bull-board/express` at `/admin/queues`.
- Implement `bootReconciler.ts` and `smtpPool.ts` (connection pooling per sender).
- Implement `emailWorker.ts` with `moveToDelayed` and `DelayedError` support.

### Phase 3 — Ingestion & Search Pipelines
- Build `scheduleService.ts` for pre-allocating time slots across senders and bulk inserting DB rows (`prisma.email.createMany`) and delayed jobs (`emailQueue.addBulk`).
- Implement `searchService.ts` for creating Elasticsearch indices and handling async status updates and queries.
- Build Express routes for `/api/emails/*` and `/api/senders/quotas`.

### Phase 4 — OAuth & Alerting Systems
- Implement Google OAuth using Passport.js with JWT cookie sessions.
- Implement Slack OAuth v2 (`incoming-webhook` scope) flow and stored user connections.
- Wire deduplicated Slack alerts inside the BullMQ worker when rate limits trigger.

### Phase 5 — Next.js Dashboard
- Build Login UI (`/login`) with Google OAuth button.
- Build Dashboard UI (`/dashboard`) featuring top header with user avatar, Slack status pill, and live per-sender quota progress bars.
- Implement Compose Modal with client-side PapaParse CSV parser, variable hints (`{{firstName}}`), and schedule configuration.
- Implement Scheduled and Sent email tables with loading skeletons, empty states, Ethereal preview links, and instant Elasticsearch search bar.

### Phase 6 — Chaos Testing & Documentation
- Implement `backend/scripts/chaos-test.ts` to schedule 1,000 emails, execute `SIGKILL` on the worker process mid-run, restart, and assert zero duplicated sends and zero dropped jobs.
- Complete `README.md` containing architecture diagrams, local setup instructions, trade-offs, and demo walkthrough guide.