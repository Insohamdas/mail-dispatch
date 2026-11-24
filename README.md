# ReachInbox Distributed Email Job Scheduler

A crash-resilient, production-grade distributed cold email scheduling platform engineered with **Next.js 15**, **Express TypeScript**, **BullMQ v5 + Redis 7 (AOF enabled)** delayed jobs, **PostgreSQL 16 (Prisma)**, **Elasticsearch 8** instant full-text search, pooled **Ethereal SMTP**, **Google OAuth 2.0**, **Slack OAuth v2** rate-limit alerting, and an **Isolated OpenAI Compose Layer**.

---

## 🏗️ Architecture Overview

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
                                   │        │
                                   │        ▼
                                   │  ┌──────────────────────────┐
                                   │  │ Pooled Ethereal SMTP     │
                                   └──┤ (Persistent Connections) │
                                      └──────────────────────────┘

                   Isolated Fail-Open AI Layer (Non-blocking):
                   ┌──────────────────────────────────────────────┐
                   │  POST /api/ai/autocomplete (gpt-4o-mini)     │
                   │  POST /api/ai/voice-compose (gpt-4o-mini)    │
                   └──────────────────────────────────────────────┘
```

---

## ⚡ Core Technical Guardrails ("What NOT to do" vs "What TO do")

| Core Area | ❌ What NOT to Do (Anti-Patterns) | ✅ What TO Do (Production Implementation) |
| :--- | :--- | :--- |
| **Scheduling Engine** | Using `node-cron`, `cron`, `agenda`, `setInterval`, or OS-level `crontab`. | **BullMQ v5 Delayed Jobs** (`delay = targetMs - nowMs`) with pre-allocated staggered timestamp slots. **Zero cron libraries used.** |
| **Worker Engine** | Deprecated BullMQ v1 `QueueScheduler`. | Native BullMQ v5 worker with `(job, token)` and `job.moveToDelayed()` + `throw new DelayedError()`. |
| **Rate Limiter** | In-memory variables (`let count = 0`) that wipe on restart or fail across worker instances. | **Atomic Redis Lua Script** executing `INCR` + `EXPIRE` atomically per sender hour window (`rl:{senderId}:{YYYY-MM-DD-HH}`). |
| **Limit Spilling** | Throwing generic `Error` or dumping jobs into Dead Letter Queues (DLQ). | Rescheduling via `job.moveToDelayed(nextHourTs)` preserving retry attempts and updating DB state to `RATE_LIMITED`. |
| **Persistence** | Default in-memory Redis RAM configuration. | **Redis with AOF persistence** (`--appendonly yes`) + named volumes + **Startup Boot Reconciler** on process boot. |
| **Deduplication** | Retrying jobs blindly, risking duplicate sends to recipients. | **Triple-layer Idempotency**: Deterministic `jobId = "email:" + id`, DB `@@unique([campaignId, recipient])`, atomic SQL state claims. |
| **Slack Alerts** | Hardcoded webhooks or spamming 500 alerts for 500 rate-limited emails. | **Slack OAuth v2** (`incoming-webhook` scope) + **Redis atomic lock** (`SET slack_alert:... 1 NX EX 3600`) ensuring max 1 alert/sender/hour. |
| **Search Engine** | Querying PostgreSQL using `LIKE %query%`. | **Elasticsearch 8 integration** with async bulk indexing and instant sub-second multi-field prefix & fuzzy search. |
| **AI Layer** | Blocking worker or DB operations on LLM calls. | **Strictly Isolated Fail-Open AI Module** returning empty fallback on key missing or timeout without affecting queuing. |

---

## 🚀 Step-by-Step Setup Instructions

### 1. Prerequisites
- **Docker & Docker Compose** (v24+)
- **Node.js 20+** & **npm**

### 2. Infrastructure Setup
Start the local PostgreSQL, Redis (with Append-Only File persistence), and Elasticsearch containers:

```bash
# Clone the repository
git clone https://github.com/your-username/reachinbox-scheduler.git
cd reachinbox-scheduler

# Start containerized services
docker compose up -d

# Verify containers are healthy
docker compose ps
```

The services will expose:
- **PostgreSQL 16**: `localhost:5432` (`reachinbox` / `postgres` / `postgres`)
- **Redis 7 (AOF enabled)**: `localhost:6379`
- **Elasticsearch 8.15**: `localhost:9200`

### 3. Environment Configuration

Copy `.env.example` to both the root and `backend/`:

```bash
cp .env.example .env
cp .env.example backend/.env
```

#### How to configure third-party credentials:
1. **Google OAuth 2.0 (Required for Login)**:
   - Navigate to [Google Cloud Console](https://console.cloud.google.com/) -> **APIs & Services** -> **Credentials**.
   - Create an **OAuth 2.0 Client ID** (Application type: *Web application*).
   - Set Authorized redirect URI to: `http://localhost:4000/api/auth/google/callback`.
   - Copy Client ID and Client Secret into `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`.

2. **Slack OAuth v2 (Optional for Rate-Limit Alerting)**:
   - Navigate to [Slack API: Your Apps](https://api.slack.com/apps) -> **Create New App** -> **From scratch**.
   - Under **OAuth & Permissions** -> **User Token Scopes / Bot Scopes**, add `incoming-webhook`.
   - Set Redirect URL to: `http://localhost:4000/api/slack/oauth/callback`.
   - Copy Client ID, Client Secret, and Signing Secret into `SLACK_CLIENT_ID`, `SLACK_CLIENT_SECRET`, and `SLACK_SIGNING_SECRET`.

3. **OpenAI API Key (Optional for AI Composer)**:
   - Provide your `OPENAI_API_KEY` (e.g. `sk-...`).
   - If omitted, the scheduler and manual composer continue working 100% (fail-open mode).

### 4. Backend Database Setup & Seeding

```bash
cd backend

# Install dependencies
npm install

# Apply Prisma database migrations
npx prisma migrate dev --name init

# Seed 3 auto-generated Ethereal SMTP senders
npm run seed
```

> **Note on Ethereal SMTP**: The seed script calls `nodemailer.createTestAccount()` to automatically provision 3 real Ethereal SMTP sender accounts with valid credentials and sets their hourly limits to 50 emails/hour and 2,000ms delay.

### 5. Running the Application

Open three terminal windows for local development:

```bash
# Terminal 1: Start Express API server (port 4000)
cd backend
npm run dev

# Terminal 2: Start BullMQ Queue Worker (standalone process)
cd backend
npm run worker

# Terminal 3: Start Next.js Frontend (port 3000)
cd frontend
npm install
npm run dev
```

Visit **`http://localhost:3000`** in your browser.
Bull Board queue monitoring dashboard is available at **`http://localhost:4000/admin/queues`**.

---

## 🔬 Core Mechanism Deep-Dives

### 1. Zero-Cron Pre-Allocated Scheduling Engine
ReachInbox strictly eliminates OS crons or libraries like `node-cron` / `agenda`.
When scheduling bulk campaigns via `scheduleService.ts`:
1. The service calculates exact future timestamps for each lead, staggering deliveries across active senders in round-robin fashion respecting `delayBetweenMs` and `hourlyLimit`.
2. All emails are inserted into PostgreSQL within a single high-throughput transactional batch (`createMany`).
3. Jobs are pushed to BullMQ via `enqueueEmailJobs()` with a deterministic delayed option:
   ```typescript
   const delay = Math.max(0, email.scheduledAt.getTime() - Date.now());
   await emailQueue.add('send-email', { emailId: email.id }, {
     jobId: `email:${email.id}`,
     delay,
     attempts: 3,
     backoff: { type: 'exponential', delay: 5000 },
     removeOnComplete: true,
   });
   ```
4. BullMQ stores delayed jobs in a Redis sorted set ordered by execution Unix timestamp. When a job's timestamp arrives, Redis promotes it to the active list without polling loops.

### 2. Restart Persistence & Crash Recovery
- **Redis AOF Configuration**: Redis runs with `--appendonly yes --appendfsync everysec` mapped to persistent Docker volumes. In-flight delayed timers survive sudden restarts with at most 1 second of fsync exposure.
- **Startup Boot Reconciler (`bootReconciler.ts`)**:
  When the worker process starts, it performs a 2-stage healing audit before consuming jobs:
  1. Any email stuck in `SENDING` state whose worker process crashed mid-flight is updated to `FAILED` with message `"Interrupted by worker restart"`.
  2. Any `SCHEDULED` or `RATE_LIMITED` email in Postgres whose BullMQ job is missing from Redis is re-enqueued with its original scheduled timestamp.

### 3. Atomic Token-Bucket Rate Limiter & Concurrency
Rate limiting must be atomic across distributed workers. We enforce this using an atomic Redis Lua script (`reserveSlotAndQuota.lua`):
1. Calculates hourly bucket key `rl:{senderId}:{YYYY-MM-DD-HH}` and sliding delay pointer `next_send:{senderId}`.
2. In a single atomic transaction:
   - If hourly count >= limit: Returns `HOUR_FULL`.
   - If current timestamp < next send pointer: Updates pointer and returns `WAIT` with next available millisecond.
   - Otherwise: Increments counter (`INCR`), sets TTL to 3,900s, updates `next_send`, and returns `OK`.
3. If `HOUR_FULL`, the worker shifts the job to the next hour window with jitter using BullMQ v5 native delay advancement:
   ```typescript
   await job.moveToDelayed(nextHourTs, token);
   throw new DelayedError();
   ```
   This defers the job without burning retry attempts or dumping it into a Dead Letter Queue.

### 4. Triple-Layer Idempotency Guard
To ensure cold outreach leads are **never** emailed twice:
1. **BullMQ Deterministic Job ID**: `jobId = "email:" + email.id`. Even if `add()` is triggered repeatedly, Redis ignores duplicates.
2. **Database Unique Constraint**: `@@unique([campaignId, recipient])` prevents duplicate leads in the same campaign.
3. **Atomic State Transition**: Workers claim jobs via atomic SQL:
   ```typescript
   const claim = await prisma.email.updateMany({
     where: { id: email.id, status: { in: ['SCHEDULED', 'RATE_LIMITED'] } },
     data: { status: 'SENDING', processingStartedAt: new Date() },
   });
   if (claim.count === 0) {
     await refundQuota(email.senderId, hourWindow);
     return { skipped: true };
   }
   ```
   If another worker already picked up the email, the claim count returns `0` and the worker safely aborts.

### 5. Slack OAuth v2 & Deduplicated Rate-Limit Alerts
- Users connect Slack via OAuth v2 with `incoming-webhook` scope. Webhook URLs are stored dynamically per user in PostgreSQL.
- Rate-limit alerts are sent in rich Slack Block Kit format showing the sender email, limit, and exact reset time.
- **Hourly Deduplication**: To avoid spamming Slack channels when thousands of emails hit an hourly cap simultaneously, the worker acquires an atomic Redis lock:
  ```typescript
  const locked = await redisClient.set(`slack_alert:${senderId}:${hourWindow}`, '1', 'EX', 3600, 'NX');
  if (locked) {
    await sendSlackBlockAlert(...);
  }
  ```
  This guarantees at most 1 Slack notification per sender per hour.

---

## 🧪 1,000-Email Chaos & Crash Recovery Test

The repository includes a standalone chaos test script that validates crash tolerance, zero email loss, zero duplicate sends, and strict hourly rate limit adherence under forceful process crashes (`kill -9`).

### Running the Test
```bash
cd backend

# Quick sanity run (20 emails)
npm run chaos -- --count=20 --cleanup

# Full ReachInbox 1,000-Email Chaos Test
npm run chaos -- --count=1000 --hourlyLimit=5 --delayMs=1000 --cleanup
```

### Chaos Test Lifecycle
1. **State Reset**: Verifies test user & senders, and purges Redis rate-limit counters.
2. **Ingestion & Ingestion Latency**: Schedules 1,000 emails with `{{firstName}}` and `{{company}}` template variables, logging total ingestion duration and round-robin sender assignment.
3. **Mid-Flight `kill -9`**: Spawns a real worker child process, monitors live transitions, and forcefully terminates the worker with `child.kill('SIGKILL')` while emails are being sent.
4. **Recovery & Reconciliation**: Waits 2 seconds in crashed state, spawns a fresh recovery worker that runs `reconcileOnBoot()`, processes the queue for 8 seconds, and stops gracefully with `SIGTERM`.
5. **Auditing & Assertions**: Audits PostgreSQL, BullMQ, and Redis, generating a pass/fail table:
   - **Zero Duplicates**: Verifies `COUNT(*) === COUNT(DISTINCT recipient)` and no message ID was duplicated.
   - **Zero Lost Jobs**: Asserts 100% of the 1,000 emails are accounted for across `SENT`, `RATE_LIMITED`, `SCHEDULED` in BullMQ, or `FAILED` (if killed mid-SMTP).
   - **Rate Limits Respected**: Confirms no sender's Redis hourly counter exceeded the configured `hourlyLimit`.
6. **Cleanup**: Automatically purges test jobs, database rows, Elasticsearch documents, and Redis keys when `--cleanup` is specified.

---

## 🤖 Isolated AI Compose Module

The AI layer is built to assist cold email writers without impacting the core queue pipeline:

1. **Gmail-Style Inline Tab Autocomplete**:
   - `POST /api/ai/autocomplete` powered by `gpt-4o-mini`.
   - Dual-layer mirrored `<SmartTextarea>` overlays ghost text suggestion at cursor end.
   - Pressing `Tab` accepts the suggestion; `Esc` dismisses it.
   - 450ms debouncing and `AbortController` cancellation prevent UI jitter.
   - **Fail-Open**: If OpenAI is not configured, disabled, or rate-limited, the endpoint immediately returns `200 { suggestion: "" }`. Typing never breaks.

2. **Voice-to-Informal Cold Outreach**:
   - Web Speech API listens continuously to user speech dictation.
   - `POST /api/ai/voice-compose` transforms unstructured stream-of-consciousness dictation into a polished, conversational cold email.
   - Weaves in CSV personalization tokens (`{{firstName}}`, `{{company}}`) automatically.
   - If key is missing, fails cleanly with a friendly `503` toast without crashing the form.

---

## ⚖️ Assumptions, Shortcuts & Trade-Offs

1. **At-Most-Once Delivery on Mid-SMTP SIGKILL**:
   - *Trade-Off*: When a worker process receives `kill -9` *after* opening an SMTP socket but *before* writing the confirmation to Postgres, `bootReconciler` marks that email `FAILED` rather than automatically re-sending it.
   - *Rationale*: In cold email outreach, a duplicate email sent to an enterprise lead is far more damaging to sender reputation than an email flagged as `FAILED` for manual review in the UI.
2. **Eventual Consistency in Elasticsearch**:
   - *Trade-Off*: Elasticsearch bulk indexing and worker status updates are executed asynchronously (`.catch(() => {})`) outside the database transaction.
   - *Rationale*: PostgreSQL remains the strict transactional source of truth. A temporary Elasticsearch outage or ingestion delay never halts email delivery or queue processing.
3. **Decoupled AI Layer (Fail-Open)**:
   - *Trade-Off*: AI endpoints are completely stateless and isolated from BullMQ and PostgreSQL email entities.
   - *Rationale*: LLM latency or OpenAI API outages must never jeopardize high-volume background email dispatching.
4. **Single-Node Ethereal Testing**:
   - *Shortcut*: The project uses Ethereal SMTP for testing real network roundtrips with message preview URLs. In multi-region production, this pool connects to AWS SES or SendGrid with identical pooled transporter semantics.

---

## 📋 Feature Checklist

### Backend & Queue Architecture
- [x] BullMQ v5 queue with delayed jobs (strictly zero cron libraries)
- [x] Atomic token-bucket rate limiter via Redis Lua (`reserveSlotAndQuota.lua`)
- [x] Rescheduling with `moveToDelayed()` and `DelayedError` upon hitting hourly limit
- [x] Multi-sender round-robin distribution with per-sender delay and hourly limits
- [x] Pooled Nodemailer transporters with Ethereal preview URLs
- [x] Triple-layer idempotency guard (`jobId = email:{id}`, DB unique constraint, atomic state claim)
- [x] Crash persistence with Redis AOF (`everysec`) and startup `bootReconciler`
- [x] Google OAuth 2.0 with HTTP-only JWT session cookie (`reachinbox_token`)
- [x] Slack OAuth v2 (`incoming-webhook`) with hourly Redis alert deduplication
- [x] Bull Board monitoring UI mounted at `/admin/queues`
- [x] Elasticsearch 8 instant multi-field search engine (`tookMs` telemetry)
- [x] 1,000-email `kill -9` chaos test script (`npm run chaos`)

### Frontend UI & User Experience
- [x] Next.js 15 App Router with Tailwind CSS and shadcn/ui components
- [x] Unified Email Dashboard with Scheduled and Sent tabs
- [x] Live Elasticsearch search bar with millisecond latency pill indicator
- [x] Real-time Sender Quota progress bars with countdown timer to hourly reset
- [x] Rich Email Detail view with Ethereal preview link, raw logs, and retry trigger
- [x] Recipient chip input with drag-and-drop CSV parser and variable extraction
- [x] Send Later popover with calendar picker and quick presets
- [x] Dual-layer `SmartTextarea` with ghost autocomplete suggestion on `Tab`
- [x] Pulsing Voice Compose button powered by Web Speech API
- [x] Slack integration status and one-click disconnect button

---

## 📄 License

MIT © ReachInbox Candidate Submission
