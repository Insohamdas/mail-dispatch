# ReachInbox Email Job Scheduler

A crash-resilient, production-grade distributed Email Job Scheduler engineered with **Next.js 15**, **Express TypeScript**, **BullMQ v5 + Redis 7 (AOF enabled)** delayed jobs, **PostgreSQL 16 (Prisma)**, **Elasticsearch 8** instant full-text search, pooled **Ethereal SMTP**, **Google OAuth**, and **Slack OAuth v2** rate-limit alerting.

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
```

---

## ⚡ Core Technical Guardrails ("What NOT to do" vs "What TO do")

| Core Area | ❌ What NOT to Do (Common Anti-Patterns) | ✅ What TO Do (Our Production Implementation) |
| :--- | :--- | :--- |
| **Scheduling Engine** | Using `node-cron`, `cron`, `agenda`, `setInterval`, or OS-level `crontab`. | **BullMQ v5 Delayed Jobs** (`delay = targetMs - nowMs`). Zero cron libraries used. |
| **Worker Engine** | Deprecated BullMQ v1 `QueueScheduler`. | Native BullMQ v5 worker with `(job, token)` and `job.moveToDelayed()` + `throw new DelayedError()`. |
| **Rate Limiter** | In-memory variables (`let count = 0`) that wipe on restart or fail across worker instances. | **Atomic Redis Lua Script** executing `INCR` + `EXPIRE` atomically per sender hour window (`rl:{senderId}:{YYYY-MM-DD-HH}`). |
| **Limit Spilling** | Throwing generic `Error` or dumping jobs into Dead Letter Queues (DLQ). | Rescheduling via `job.moveToDelayed(nextHourTs)` preserving retry attempts and updating DB state to `RATE_LIMITED`. |
| **Persistence** | Default in-memory Redis RAM configuration. | **Redis with AOF persistence** (`--appendonly yes`) + named volumes + **Startup Boot Reconciler** on process boot. |
| **Deduplication** | Retrying jobs blindly, risking duplicate sends to recipients. | **Triple-layer Idempotency**: Deterministic `jobId = "email:" + id`, DB `@@unique([campaignId, recipient])`, atomic SQL state claims. |
| **Slack Alerts** | Hardcoded webhooks or spamming 500 alerts for 500 rate-limited emails. | **Slack OAuth v2** (`incoming-webhook` scope) + **Redis atomic lock** (`SET slack_alert:... 1 NX EX 3600`) ensuring max 1 alert/sender/hour. |
| **Search Engine** | Querying PostgreSQL using `LIKE %query%`. | **Elasticsearch 8 integration** with async bulk indexing and instant sub-second search. |

---

## 🚀 Quickstart Guide

### 1. Prerequisites
- Docker & Docker Compose
- Node.js 20+ & npm

### 2. Start Infrastructure Services
```bash
# Start Postgres 16, Redis 7 (AOF), Elasticsearch 8
docker compose up -d

# Verify services are healthy
docker compose ps
```

### 3. Backend Setup
```bash
cd backend

# Copy environment template
cp ../.env.example .env

# Install dependencies
npm install

# Run database migrations
npx prisma migrate dev --name init

# Seed 3 auto-generated Ethereal SMTP senders
npm run seed

# Terminal 1: Start Express API server (includes Bull Board at http://localhost:5000/admin/queues)
npm run dev

# Terminal 2: Start BullMQ Worker process (runs bootReconciler on startup)
npm run worker
```

### 4. Frontend Setup
```bash
cd frontend

# Install dependencies
npm install

# Start Next.js development server
npm run dev
# Open http://localhost:3000 in your browser
```

---

## 🧪 Chaos Testing (`backend/scripts/chaosTest.ts`)

To verify system resilience under crash scenarios:
```bash
cd backend
npm run chaos-test
```

This automated test:
1. Schedules 1,000 emails across 3 Ethereal senders.
2. Simulates high-load worker execution.
3. Issues `process.kill(workerPid, 'SIGKILL')` mid-execution.
4. Restarts worker and runs `bootReconciler`.
5. Asserts:
   - **Zero duplicate emails sent to SMTP**.
   - **Zero lost emails**.
   - **All rate-limited emails successfully shifted to the next hour window**.

---

## 🤖 AI Composer Features

1. **Gmail-Style Tab Autocomplete:**
   - Stateless `POST /api/ai/autocomplete` powered by `gpt-4o-mini`.
   - Real-time inline ghost suggestions accepted via `Tab`.
   - Fail-open circuit breaker ensuring core scheduler operates uninterrupted if AI API is unavailable.

2. **Voice-to-Informal Cold Email Generator:**
   - Web Speech API voice capture.
   - `POST /api/ai/voice-compose` endpoint converting natural human speech into high-converting informal outreach with CSV personalization tokens (`{{firstName}}`, `{{company}}`).

