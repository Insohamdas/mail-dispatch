# Hackathon Implementation Task List (`HACKATHON_TASKS.md`)

This document outlines the actionable, phased engineering tasks required to build, test, and present the ReachInbox Email Job Scheduler for competitive hackathon evaluation.

---

## 🏆 Scoring Criteria Alignment Matrix

| Evaluation Dimension | Weight | Key Technical Differentiator |
| :--- | :--- | :--- |
| **Architectural Rigor** | 30% | Zero cron loops, BullMQ v5 delayed engine, Redis AOF persistence, atomic Lua limiter |
| **Crash Recovery & Chaos Resilience** | 25% | `bootReconciler` restoring state after `kill -9`, triple idempotency, zero lost or duplicate emails |
| **Performance & Scale** | 20% | Pre-allocated spaced slots, Nodemailer connection pooling per sender, Elasticsearch 8 indexing |
| **Product & UX Polish** | 15% | Next.js 15 dashboard, live Redis quota meters, Gmail-style Tab autocomplete, Voice composer |
| **Operational Visibility** | 10% | Bull Board mounted at `/admin/queues`, real Slack OAuth v2 rate-limit alerts with deduplication |

---

## Phase 1: Core Infrastructure & Data Layer
- [x] Configure `docker-compose.yml` with PostgreSQL 16, Redis 7 (`--appendonly yes`), and Elasticsearch 8.
- [x] Create production stack in `docker-compose.prod.yml`.
- [x] Define Prisma schema (`backend/prisma/schema.prisma`) modeling:
  - `User` (Google OAuth identity)
  - `SlackIntegration` (OAuth v2 webhook credentials)
  - `Sender` (Ethereal SMTP credentials, hourly limits, min delay)
  - `Campaign` (Metadata, template, timing)
  - `Email` (Status enum: SCHEDULED, RATE_LIMITED, SENDING, SENT, FAILED; indexes & idempotency constraints)
- [x] Implement database seed script (`backend/prisma/seed.ts`) to auto-provision 3 verified Ethereal SMTP senders.
- [x] Write sender utility script (`backend/scripts/createSenders.ts`).

---

## Phase 2: BullMQ Queue Engine & Atomic Rate Limiter
- [x] Initialize BullMQ queue (`backend/src/queue/emailQueue.ts`) with deterministic `jobId: "email:" + id`.
- [x] Develop Redis Lua scripts:
  - `backend/src/rateLimiter/reserveSlotAndQuota.lua` (atomic check-and-reserve of hourly quota and delay slot)
  - `backend/src/rateLimiter/refundQuota.lua` (quota rollback on dispatch failure)
- [x] Build BullMQ worker engine (`backend/src/queue/emailWorker.ts`) implementing:
  - Non-blocking reschedule with `job.moveToDelayed()` and `throw new DelayedError()`
  - Atomic DB claim (`status = SENDING`)
  - Connection-pooled SMTP dispatch via Nodemailer (`backend/src/mail/smtpPool.ts`)
  - Status updates and Elasticsearch indexing
- [x] Implement boot reconciler (`backend/src/queue/bootReconciler.ts`) to auto-heal dropped or orphaned jobs on restart.
- [x] Mount Bull Board UI at `/admin/queues` (`backend/src/queue/bullBoard.ts`).

---

## Phase 3: Scheduling Pipeline & Search Engine
- [x] Implement pre-allocated slot scheduling algorithm in `backend/src/services/scheduleService.ts`:
  - Round-robin multi-sender distribution
  - Dynamic slot calculation respecting `minDelayMs` and hourly limits
  - Transactional bulk write (`prisma.email.createMany`) and bulk delayed enqueue (`emailQueue.addBulk`)
- [x] Set up Elasticsearch client and index initializer (`backend/src/search/elasticsearch.ts`).
- [x] Implement asynchronous email log indexing and real-time search endpoint (`backend/src/search/emailSearch.ts`).
- [x] Implement live Redis quota telemetry service (`backend/src/services/quotaService.ts`).

---

## Phase 4: Integrations (OAuth, Slack, AI)
- [x] Implement Google OAuth2 flow via Passport.js and HTTP-only JWT cookies (`backend/src/auth/`).
- [x] Implement Slack OAuth v2 flow (`incoming-webhook` scope) and token persistence (`backend/src/slack/slackAuth.ts`).
- [x] Build deduplicated Slack alert manager with Redis atomic lock (`SET slack_alert:... 1 NX EX 3600`) (`backend/src/slack/slackAlert.ts`).
- [x] Build isolated OpenAI Tab autocomplete endpoint (`backend/src/ai/autocomplete.ts`).
- [x] Build isolated OpenAI Voice-to-informal cold email endpoint (`backend/src/ai/voiceCompose.ts`).

---

## Phase 5: Next.js 15 Reactive Dashboard
- [x] Build modern layout with responsive `Sidebar`, `TopSearchBar` with Elasticsearch latency badge, and `UserMenu`.
- [x] Implement live Redis sender quota meter widgets (`SenderQuotaBars.tsx`).
- [x] Build Slack connection button pill (`SlackConnectBtn.tsx`).
- [x] Build Email Table with real-time status badges, Ethereal preview links, and instant retry button for failed jobs.
- [x] Build Compose modal with:
  - Client-side PapaParse CSV uploader with variable extractor (`{{firstName}}`, etc.)
  - Send later datetime picker popover
  - SmartTextarea with inline ghost autocomplete (`Tab` to accept)
  - VoiceComposeBtn with mic speech-to-text generating casual cold email copy

---

## Phase 6: Chaos Validation & Judge Walkthrough
- [x] Write executable chaos test script (`backend/scripts/chaosTest.ts`):
  - Schedules 1,000 emails across 3 senders
  - Executes `kill -9` on worker process
  - Restarts worker and runs `bootReconciler`
  - Asserts 0 duplicate emails sent, 0 lost emails, correct rate-limit hour rolls
- [x] Document step-by-step presentation walkthrough in `README.md`.

