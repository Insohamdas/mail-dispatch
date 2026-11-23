# ReachInbox Email Job Scheduler — Features & Architecture Matrix

This document details the core functional requirements, the critical technical guardrails (**What NOT to do vs. What TO do**), and the advanced, production-grade features built into this implementation to surpass standard hackathon submissions.

## 1. Hackathon Blueprint: "What NOT to Do" vs. "What TO Do"

Most candidate submissions fail or get disqualified due to naive architectural shortcuts. The table below outlines how this project rectifies these pitfalls.

| Core Problem Area | ❌ What NOT to Do (Common Mistakes) | ✅ What TO Do (Our Production Implementation) | 
| ----- | ----- | ----- | 
| **Scheduler Core** | Using `node-cron`, `cron`, `agenda`, `setInterval`, or OS-level `crontab`. | **BullMQ v5 Delayed Jobs** (`delay = targetMs - nowMs`). Zero cron libraries used. | 
| **Queue Versioning** | Instantiating BullMQ v1 `QueueScheduler` (deprecated/removed in v2+). | Native **BullMQ v5 Worker engine** using `(job, token)` with `job.moveToDelayed()` + `throw new DelayedError()`. | 
| **Hourly Rate Limits** | In-memory variables (`let sendCount = 0`) that reset on server restart or fail across multiple workers. | **Atomic Redis Lua Script** executing `INCR` + `EXPIRE` atomically per sender hour window (`rl:{senderId}:{YYYY-MM-DD-HH}`). | 
| **Job Spilling on Limits** | Throwing generic `Error`, failing the job, or dumping rate-limited jobs into Dead Letter Queues. | Updating DB `scheduledAt` to next hour start, rescheduling via **`job.moveToDelayed(nextHourTs)`**, throwing `DelayedError` (preserving retries). | 
| **Concurrency Controls** | Using BullMQ's queue-wide `limiter` option (which blocks Sender B when Sender A hits a rate limit). | **Per-sender delay pointer** in Redis (`next_send:{senderId}`) enforcing spacing per sender while allowing parallel multi-sender execution. | 
| **Restart Persistence** | Default Redis RAM configuration (data lost on `docker restart`) or un-persisted delayed state. | **Redis with AOF persistence** (`--appendonly yes`) + named Docker volumes + **Startup Boot Reconciler** query on process boot. | 
| **Duplicate Delivery** | Retrying jobs blindly without state checks, causing recipients to receive duplicate cold emails on worker crashes. | **Triple-layer Idempotency**: Deterministic `jobId = "email:" + id"`, DB `@@unique([campaignId, recipient])`, and atomic SQL state claims. | 
| **Slack Notifications** | Hardcoded webhooks or spamming 500 Slack alerts when 500 emails hit the rate limit simultaneously. | **Real Slack OAuth v2 flow** (`incoming-webhook` scope) + **Redis atomic lock** (`SET slack_alert:... 1 NX EX 3600`) ensuring **at most 1 alert/sender/hour**. | 
| **Search Engine** | Querying PostgreSQL using `LIKE %query%` for searching email subject/body. | **Elasticsearch 8 integration** with async bulk indexing on schedule/send and real-time full-text search endpoints. | 

---

## 2. Core Mandatory Features (Fully Implemented)

### 2.1 Backend Architecture & Scheduling
* **BullMQ v5 + Redis Delayed Engine:** Full delayed-job processing without any polling or cron loops.
* **Multi-Sender Ethereal SMTP Pool:** Dynamic Nodemailer connection pooling per sender (`smtp.ethereal.email`), avoiding TCP handshake overhead per email.
* **Deterministic Idempotency:** DB-level state locks (`status IN ('SCHEDULED', 'RATE_LIMITED') -> 'SENDING'`) ensure zero duplicate emails even under server restart or worker crash.
* **Boot Reconciler (Crash Recovery):** On startup, scans PostgreSQL for orphaned `SCHEDULED`/`RATE_LIMITED` rows missing from Redis and re-enqueues them automatically.
* **Live Queue Telemetry:** Integrated Bull Board dashboard mounted at `/admin/queues` for real-time queue visibility (active, delayed, completed, failed).

### 2.2 Dashboard & Lead Ingestion
* **Google OAuth Authentication:** Real Google OAuth login flow producing HTTP-only JWT session cookies.
* **Bulk Lead CSV Processing:** Client-side CSV/TXT file parsing using `papaparse` with real-time detected lead counts and template syntax validation.
* **Scheduled Email Management:** Paginated views displaying recipient, subject, assigned sender, scheduled execution time, and real-time delivery status.
* **Sent Email Management:** Detailed log displaying recipient, subject, delivery timestamp, message ID, and Ethereal test message preview links.

---

## 3. Advanced Upgrades Beyond the Basic Spec

To stand out against 300+ submissions, we selected and built 10 production-grade features divided into three strategic categories: **Cold Email Domain Authority**, **Visual Demo Impact**, and **System Reliability & DevOps**.

### Category 1: Cold Email Domain Authority (ReachInbox Focus)

#### 🚀 Feature 1: CSV Personalization Engine (`{{variables}}`)
* **Capability:** Recipient CSV files can contain custom metadata columns (`firstName`, `company`, `title`).
* **Implementation:** The scheduler dynamically interpolates placeholders (e.g., `Hello {{firstName}} from {{company}}`) into unique subject and body strings per recipient prior to enqueuing.

#### 🚀 Feature 2: Sender Warm-Up Ramp (Dynamic Limit Scaling)
* **Capability:** Mimics real ReachInbox account warming by gradually ramping a new sender's hourly limit day-by-day (e.g., Day 1: 10/hr, Day 2: 25/hr, Day 3: 50/hr).
* **Implementation:** The worker calculates the sender's account age and evaluates `effectiveLimit = min(sender.hourlyLimit, getWarmupCap(accountAgeDays))` inside the Redis Lua rate-limit check.

#### 🚀 Feature 3: Send-Window & Timezone Guard (9 AM – 6 PM Recipient Local Time)
* **Capability:** Prevents cold emails from landing in recipient inboxes at 2:00 AM local time.
* **Implementation:** If an enqueued job's target time falls outside the sender/recipient send-window (e.g., weekends or outside 09:00–18:00), the worker automatically shifts the job execution time to the start of the next valid window via `job.moveToDelayed()`.

---

### Category 2: Visual Demo & Judge UX Impact

#### 🚀 Feature 4: Live Per-Sender Quota & Meter Dashboard
* **Capability:** The dashboard header displays live, real-time usage meters for every active sender account.
* **Implementation:** Polled via TanStack Query from `/api/senders/quotas`, querying Redis hourly keys to render visual progress bars (e.g., `sender1@ethereal.email: 42 / 50 sent this hour — Resets in 18m`).

#### 🚀 Feature 5: One-Click Ethereal Mail Inspector (`previewUrl`)
* **Capability:** Evaluators do not need to check terminal logs or log into Ethereal manually to confirm delivery.
* **Implementation:** Captures `nodemailer.getTestMessageUrl(info)` on delivery, stores it in PostgreSQL and Elasticsearch, and renders a **"View Delivered Email"** button directly on every row in the Sent Emails UI.

#### 🚀 Feature 6: 1-Click Failed Job Retry Engine
* **Capability:** If an email fails due to transient SMTP errors or worker crashes, it is cleanly captured in a dedicated status view.
* **Implementation:** Provides a **"Retry Email"** button in the UI that resets the email's DB state and enqueues a fresh BullMQ job with `jobId = "email:retry:" + id`.

#### 🚀 Feature 7: Elasticsearch Query Latency Benchmarking
* **Capability:** Demonstrates real-time Elasticsearch integration over standard SQL filtering.
* **Implementation:** The UI search component highlights query latency (e.g., `Found 14 results in 8ms via Elasticsearch`) alongside filter pills for `Scheduled`, `Sent`, `Rate Limited`, and `Failed`.

---

### Category 3: System Reliability & API Integrity

#### 🚀 Feature 8: API `Idempotency-Key` Header Guard
* **Capability:** Protects the `/api/emails/schedule` API against client retries, double-clicks, or network hiccups.
* **Implementation:** Express middleware caches incoming `Idempotency-Key` header values in Redis (`SET idempotency:{key} {responseJson} EX 86400 NX`). Duplicate requests instantly receive the cached 201 Created response without re-triggering DB inserts or queue jobs.

#### 🚀 Feature 9: Pre-Allocated Slot Staggering (Thundering Herd Prevention)
* **Capability:** When 1,000 emails are scheduled for the exact same start time, they do not flood Redis simultaneously at `startTime`.
* **Implementation:** At schedule time, the backend pre-allocates execution timestamps (`startTime + index * minDelayMs`), spilling over-quota leads into subsequent hour buckets automatically before jobs enter the queue.

#### 🚀 Feature 10: Deduplicated Slack Notification Manager
* **Capability:** Connects real Slack workspaces via OAuth v2 (`incoming-webhook` scope) to alert teams when rate limits are breached.
* **Implementation:** Uses a Redis lock (`SET slack_alert:{sender}:{hour} 1 NX EX 3600`) so that when 500 emails hit an hourly cap simultaneously, **exactly 1 clean Slack Block Kit card** is posted per sender per hour.

#### 🚀 Feature 11: Automated Chaos & Load-Testing Script (`scripts/chaos-test.ts`)
* **Capability:** Executable automated test suite for judges to verify system reliability under crash scenarios.
* **Implementation:** A CLI script that enqueues 1,000 emails, issues `process.kill(workerPid, 'SIGKILL')` mid-execution, restarts the worker process, and asserts:
  1. Zero lost emails.
  2. Zero duplicate emails sent to SMTP.
  3. All rate-limited emails successfully shifted to the next hour window.