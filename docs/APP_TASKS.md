# Application Tasks & Architecture Checklist (`APP_TASKS.md`)

This checklist documents every file, module, and contract in the ReachInbox Email Job Scheduler architecture.

---

## 📁 Repository Structure Mapping

```text
reachinbox-scheduler/
├── docker-compose.yml          # Postgres 16 + Redis 7 (AOF on) + Elasticsearch 8
├── docker-compose.prod.yml     # Optional production stack
├── .env.example
├── README.md
├── docs/                       # Architecture specifications & task tracking
│   ├── SPEC.md
│   ├── FEATURES.md
│   ├── AI_FEATURES.md
│   ├── HACKATHON_TASKS.md
│   └── APP_TASKS.md
│
├── backend/
│   ├── prisma/
│   │   ├── schema.prisma       # User, SlackIntegration, Sender, Campaign, Email
│   │   └── seed.ts             # Auto-generates 3 Ethereal SMTP senders
│   ├── scripts/
│   │   ├── createSenders.ts
│   │   └── chaosTest.ts        # 1,000-email load + kill -9 crash recovery test
│   └── src/
│       ├── index.ts            # Express API entry point (mounts Bull Board at /admin/queues)
│       ├── worker.ts           # Standalone BullMQ v5 worker entry point
│       ├── config/             # env (Zod), prisma, redis, elasticsearch
│       ├── api/                # routes, idempotency middleware, error handler
│       ├── auth/               # Google OAuth, JWT cookie, auth middleware
│       ├── queue/              # emailQueue, emailWorker, bootReconciler, bullBoard
│       ├── rateLimiter/        # reserveSlotAndQuota.lua, refundQuota.lua
│       ├── mail/               # pooled Nodemailer per sender (Ethereal)
│       ├── search/             # Elasticsearch index init, async bulk index, /search query
│       ├── slack/              # Slack OAuth v2, disconnect, deduplicated alert webhook
│       ├── ai/                 # Isolated OpenAI Tab autocomplete & Voice-to-informal-email
│       └── services/           # scheduleService (pre-allocated slots), quota queries
│
└── frontend/
    └── src/
        ├── app/                # Login, Dashboard (Scheduled / Sent), Compose, EmailDetail
        ├── components/
        │   ├── ui/             # shadcn/ui (Button, Badge, Popover, Calendar, Avatar, Skeleton)
        │   ├── layout/         # Sidebar, TopSearchBar (ES badge), UserMenu, SlackConnectBtn
        │   ├── emails/         # EmailList, EmailRow (Ethereal hover link + Retry), StatusBadge
        │   ├── compose/        # RecipientChips, SendLaterPopover, SmartTextarea, VoiceComposeBtn
        │   └── widgets/        # SenderQuotaBars (live Redis hourly usage)
        ├── hooks/              # TanStack Query hooks
        ├── lib/                # api client, csvParser (papaparse)
        └── types/              # Shared API response & domain interfaces
```

---

## 🎯 Implementation Phases Tracker

### Phase 1: Infrastructure, Database Schema, Config & Ethereal Seed — [COMPLETED]
- [x] `docker-compose.yml` (PostgreSQL 16, Redis 7 AOF, Elasticsearch 8.15.0) — Healthy & running
- [x] `.env.example`, `.env`, and `backend/.env` configured with ports, DB, Redis, ES, Auth
- [x] `backend/package.json` & `backend/tsconfig.json` configured with tsx, prisma, bullmq, ioredis, etc.
- [x] `backend/prisma/schema.prisma` defined with User, SlackIntegration, Sender, Campaign, Email
- [x] `backend/prisma/seed.ts` idempotent seed generating 3 real Ethereal SMTP senders
- [x] `backend/src/config/` (env.ts, prisma.ts, redis.ts, elasticsearch.ts)
- [x] Prisma migration `init` applied successfully
- [x] Seed verified (3 active Ethereal senders provisioned)

### Phase 2: Core Queue Engine, Atomic Rate Limiter & BullMQ Worker — [COMPLETED]
- [x] `backend/src/rateLimiter/reserveSlotAndQuota.lua` (Atomic check, slotTs calculation, INCR + EXPIRE, next_send advance)
- [x] `backend/src/rateLimiter/refundQuota.lua` (Atomic DECR rollback on claim failure)
- [x] `backend/src/rateLimiter/index.ts` (getHourWindow, getNextHourStartMs, reserveSlotAndQuota, refundQuota, getSenderHourlyUsage)
- [x] `backend/src/mail/smtpPool.ts` (Pooled Nodemailer per sender.id, sendEmailViaSender, closeAllTransporters)
- [x] `backend/src/queue/emailQueue.ts` (Queue 'email-send', maxRetriesPerRequest: null, enqueueEmailJobs in 500-job chunks)
- [x] `backend/src/queue/bullBoard.ts` (Bull Board mounted at /admin/queues wired to 'email-send')
- [x] `backend/src/queue/emailWorker.ts` (Worker 'email-send', moveToDelayed + DelayedError, atomic state claim, deduplicated Slack alert)
- [x] `backend/src/queue/bootReconciler.ts` (reconcileOnBoot heals orphaned SENDING rows & re-enqueues missing BullMQ jobs)
- [x] `backend/src/worker.ts` (Standalone worker entrypoint with reconcileOnBoot and clean SIGINT/SIGTERM shutdown)
- [x] TypeScript verification (`npx tsc --noEmit` exit code 0)

### Phase 3: Elasticsearch Search Engine, Bulk Scheduling, Idempotency & Express REST API — [COMPLETED]
- [x] `backend/src/search/searchService.ts` (Index 'emails', ensureEmailsIndex explicit mappings, bulkIndexEmails in chunks of 500, updateEmailInIndex, searchEmails multi-match with prefix/fuzziness)
- [x] `backend/src/queue/emailWorker.ts` (Hooked non-blocking updateEmailInIndex for RATE_LIMITED, SENT, and FAILED status transitions)
- [x] `backend/src/services/scheduleService.ts` (Case-insensitive deduplication, template variable interpolation, round-robin multi-sender distribution, staggered hourly-window pre-allocation, single transaction createMany in batches of 500, enqueueEmailJobs, non-blocking bulkIndexEmails)
- [x] `backend/src/services/quotaService.ts` (getSenderQuotas live Redis usage and reset ISO string calculation)
- [x] `backend/src/api/idempotency.ts` (Express idempotency middleware using `idem:{userId}:{key}` with 24h TTL, 409 on PROCESSING lock, cached response replay)
- [x] `backend/src/auth/authMiddleware.ts` (requireAuth dev-user upsert stub removed in Phase 4)
- [x] `backend/src/api/routes/emails.ts` (POST /schedule, GET /search registered before GET /:id, GET / with tab filters and sidebar counts, GET /:id, POST /:id/retry with BullMQ job removal)
- [x] `backend/src/api/routes/senders.ts` (GET /quotas and GET /)
- [x] `backend/src/index.ts` (Express server mounting cors, json limit 10mb, cookieParser, /health verifying Postgres+Redis+ES, /admin/queues Bull Board, /api routes behind requireAuth, ensureEmailsIndex on boot)
- [x] TypeScript verification (`npx tsc --noEmit` exit code 0)

### Phase 4: Google OAuth 2.0, JWT Cookie Auth, Slack OAuth v2 & Rate-Limit Alerts — [COMPLETED]
- [x] `backend/src/auth/jwt.ts` (`AUTH_COOKIE_NAME = 'reachinbox_token'`, signAuthToken, verifyAuthToken, 7-day expiry)
- [x] `backend/src/auth/google.ts` & `authRoutes.ts` (Google OAuth 2.0 flow with Redis state parameter, `/me`, `/logout`)
- [x] `backend/src/auth/authMiddleware.ts` (Strict requireAuth returning 401 Unauthorized for missing/invalid tokens, dev stub removed)
- [x] `backend/src/slack/slackRoutes.ts` & `slackService.ts` (Slack OAuth v2, disconnect endpoint, live Incoming Webhook rate-limit alerts)
- [x] `backend/src/slack/slackAlert.ts` (Hourly per-sender alert deduplication via Redis `SET ... NX EX 3600`)
- [x] `backend/src/queue/emailWorker.ts` (Wired notifyRateLimitHit on `HOUR_FULL` branch, dynamic DB lookup for zero-restart reconnect)
- [x] All Phase 4 verification checks passed (Strict 401s, JWT Cookie auth, Slack deduplication)

### Phase 5: Next.js Premium Dashboard UI, Matching Figma Layout & Elasticsearch Search — [COMPLETED]
- [x] Design system alignment (Clean white canvas, emerald primary accent, zinc surfaces, Inter font)
- [x] `frontend/src/app/login/page.tsx` (Google OAuth authentication, email inputs, emerald Login button, Suspense boundary)
- [x] `frontend/src/components/layout/Sidebar.tsx` (0N8 logo, UserMenu pill card, green outline Compose pill, CORE Scheduled/Sent counters, SenderQuotaBars, SlackConnectBtn)
- [x] `frontend/src/components/layout/TopSearchBar.tsx` (Pill search bar with ES tookMs latency indicator, filter dropdown, and refresh button)
- [x] `frontend/src/components/widgets/SenderQuotaBars.tsx` (Live Redis usage meter, hourly limit, progress bar, and countdown to hourly reset)
- [x] `frontend/src/components/emails/StatusBadge.tsx` (Soft amber pill with time for Scheduled/Rate-limited, soft zinc pill for Sent, soft red for Failed)
- [x] `frontend/src/components/emails/EmailRow.tsx` (Single-line row with recipient, status badge, bold subject, muted snippet, preview link, retry button, star)
- [x] `frontend/src/components/emails/EmailList.tsx` (Paginated list container with loading skeletons and empty state)
- [x] `frontend/src/components/emails/EmailDetailView.tsx` (Back navigation, subject title, sender info, body, rate-limit status card, Ethereal preview pill, attachments)
- [x] `frontend/src/components/compose/RecipientChips.tsx` (Green outline chips, +N badge, text input, and Upload List CSV/TXT parser with variable detection)
- [x] `frontend/src/components/compose/SendLaterPopover.tsx` (Datetime-local picker, quick presets, Cancel and Done buttons)
- [x] `frontend/src/components/compose/ComposeView.tsx` & `frontend/src/app/compose/page.tsx` (From selector, To chips, Delay and Hourly limit inputs, floating pill formatting toolbar, spacious textarea)
- [x] `frontend/src/app/dashboard/page.tsx` (Full dashboard coordinator managing list, compose, and detail views, debounced ES search, and toasts)
- [x] Zero TypeScript errors (`npx tsc --noEmit` exit code 0) & successful production build (`npm run build` exit code 0)

### Phase 6: Isolated AI Compose Layer, 1,000-Email Chaos Test & Production Documentation — [COMPLETED]
- [x] `backend/src/ai/aiService.ts` (Lazy OpenAI client, fail-open `generateAutocomplete` with 4s timeout, `generateVoiceEmail` informal prompt with 12s timeout)
- [x] `backend/src/ai/aiRoutes.ts` (Zod-validated `POST /api/ai/autocomplete` and `POST /api/ai/voice-compose`, mounted behind `requireAuth`)
- [x] `frontend/src/lib/api.ts` (`fetchAutocomplete` with `AbortSignal` support, `voiceCompose` client method)
- [x] `frontend/src/components/compose/SmartTextarea.tsx` (Dual-layer mirrored backdrop, scroll synchronization, 450ms debounce, cursor-at-end check, Tab / Esc keybindings, floating pill)
- [x] `frontend/src/components/compose/VoiceComposeButton.tsx` (Web Speech API continuous & interim recording, pulsing indicator, toast error handling)
- [x] `frontend/src/components/compose/ComposeView.tsx` (Integrated `VoiceComposeButton` in toolbar and replaced plain textarea with `SmartTextarea`)
- [x] `backend/scripts/chaosTest.ts` (Supports `--count`, `--hourlyLimit`, `--delayMs`, `--cleanup` flags; bulk schedules leads; spawns worker; triggers `SIGKILL`; runs recovery worker; asserts Zero Duplicates, Zero Lost Jobs, Rate Limits Respected)
- [x] `README.md` (Rewritten to comprehensive production standard: ASCII architecture diagram, setup instructions, zero-cron scheduling deep-dive, Redis AOF persistence, 3-layer idempotency, rate limiting, and trade-offs)
- [x] Zero TypeScript errors (`npx tsc --noEmit` exit code 0) & successful production build (`npm run build` exit code 0)

---

## 🛠️ Backend Subsystem Specifications

### 1. Database & Seeding (`backend/prisma/`)
- [x] `schema.prisma`:
  - `User`: Handles Google OAuth identity with relation to `Campaign[]` and `SlackIntegration?`.
  - `SlackIntegration`: Stores OAuth v2 incoming webhook url and bot credentials.
  - `Sender`: Ethereal SMTP host, port, user, pass, `hourlyLimit`, and `minDelayMs`.
  - `Campaign`: Holds lead batch, template, scheduling time, and `delayBetweenMs`.
  - `Email`: Models individual dispatch lifecycle with status `SCHEDULED | RATE_LIMITED | SENDING | SENT | FAILED`. Unique constraint on `[campaignId, recipient]`.
- [x] `seed.ts`:
  - Generates 3 verified Ethereal SMTP test accounts using `nodemailer.createTestAccount()`.
  - Inserts Sender records into Postgres with realistic limits (e.g., 50 emails/hr, 2000ms delay).

### 2. Standalone Scripts (`backend/scripts/`)
- [x] `createSenders.ts`: CLI utility to generate custom senders with custom limits.
- [x] `chaosTest.ts`: End-to-end chaos test scheduling 1,000 emails, killing worker via `SIGKILL`, booting reconciler, and validating at-most-once delivery.

### 3. Server & Worker Entrypoints (`backend/src/`)
- [x] `index.ts`: Express API server hosting REST endpoints, authentication cookies, CORS, and Bull Board UI at `/admin/queues`.
- [x] `worker.ts`: Dedicated worker process executing `bootReconciler` before launching the BullMQ worker instance.

### 4. Configuration (`backend/src/config/`)
- [x] `env.ts`: Zod schema validating database URLs, Redis connection, secrets, and API keys.
- [x] `prisma.ts`: PrismaClient singleton.
- [x] `redis.ts`: ioredis client configurations (`redisClient` for general queries and `redisBullMqConnection` with `maxRetriesPerRequest: null`).
- [x] `elasticsearch.ts`: Elasticsearch client connection with cluster health checks.

### 5. API Layer (`backend/src/api/`)
- [x] `routes.ts`: Central routing combining auth, emails, senders, slack, and AI.
- [x] `idempotency.ts`: Express middleware ensuring request deduping via `Idempotency-Key` headers.
- [x] `errorHandler.ts`: Centralized error catching and JSON formatting.

### 6. Authentication (`backend/src/auth/`)
- [x] `authRoutes.ts`: Native Google OAuth2 flow with Redis-backed state validation, `/me`, and `/logout`.
- [x] `jwt.ts`: Token issuance, verification (`signAuthToken`, `verifyAuthToken`), and HTTP-only cookie management (`AUTH_COOKIE_NAME`).
- [x] `authMiddleware.ts`: Strict route protection verifying JWT claims and returning 401 Unauthorized for missing/invalid credentials.

### 7. Queue Subsystem (`backend/src/queue/`)
- [x] `emailQueue.ts`: BullMQ Queue instance with delayed retry policies.
- [x] `emailWorker.ts`: High-concurrency worker using `moveToDelayed()` and `DelayedError` to defer rate-limited jobs.
- [x] `bootReconciler.ts`: Process startup reconciler recovering orphaned database rows.
- [x] `bullBoard.ts`: Bull Board UI adapter mounted to Express.

### 8. Rate Limiting (`backend/src/rateLimiter/`)
- [x] `reserveSlotAndQuota.lua`: Lua script running atomic `INCR` on `rl:{senderId}:{hour}` and sliding delay slot update `next_send:{senderId}`.
- [x] `refundQuota.lua`: Lua script decrementing hourly quota if email delivery fails.
- [x] `rateLimiter.ts`: TypeScript wrapper interfacing with Redis Lua scripts.

### 9. Mail Services (`backend/src/mail/`)
- [x] `smtpPool.ts`: Connection-pooled Nodemailer transporters per sender ID, extracting `nodemailer.getTestMessageUrl()`.

### 10. Search Services (`backend/src/search/`)
- [x] `elasticsearch.ts`: Initializes index schema with custom analyzers.
- [x] `emailSearch.ts`: Handles bulk async log indexing and instant multi-field search queries (`tookMs` telemetry).

### 11. Slack Integration (`backend/src/slack/`)
- [x] `slackRoutes.ts`: Slack OAuth v2 flow (`incoming-webhook`), status inquiry, and idempotent disconnect endpoint.
- [x] `slackService.ts`: Live Slack Block Kit rate-limit alerts with per-sender hourly deduplication (`SET slack_alert:... 1 NX EX 3600`) and dynamic DB lookup for zero-restart reconnects.

### 12. AI Assistants (`backend/src/ai/`)
- [x] `autocomplete.ts`: OpenAI `gpt-4o-mini` prompt completion projecting inline ghost suggestions on `Tab`.
- [x] `voiceCompose.ts`: Converts recorded speech transcripts into personalized, informal cold outreach copy with placeholders.

### 13. Core Scheduling Services (`backend/src/services/`)
- [x] `scheduleService.ts`: Pre-allocates spaced timestamps across senders and bulk-inserts jobs.
- [x] `quotaService.ts`: Inspects Redis keys for live dashboard meter updates.

---

## 💻 Frontend Subsystem Specifications

### 1. App Router (`frontend/src/app/`)
- [x] `layout.tsx`: Root layout with TanStack Query and theme providers.
- [x] `login/page.tsx`: Clean Google OAuth login view.
- [x] `dashboard/page.tsx`: Central dashboard with tabs for Scheduled, Sent, Quota Meters, and Slack.
- [x] `compose/page.tsx`: Campaign creation modal/page.
- [x] `emails/[id]/page.tsx`: Email inspection view with logs, preview links, and retry action.

### 2. UI Primitives (`frontend/src/components/ui/`)
- [x] `button.tsx`: Reusable button with variant styles.
- [x] `badge.tsx`: Status indicator badges.
- [x] `popover.tsx`: Floating popover component.
- [x] `calendar.tsx`: Date picker component.
- [x] `avatar.tsx`: User profile picture avatar.
- [x] `skeleton.tsx`: Loading placeholder skeletons.

### 3. Layout Components (`frontend/src/components/layout/`)
- [x] `Sidebar.tsx`: Navigation bar with quick links.
- [x] `TopSearchBar.tsx`: Search bar displaying Elasticsearch latency badge.
- [x] `UserMenu.tsx`: Authenticated user profile and logout menu.
- [x] `SlackConnectBtn.tsx`: Slack OAuth connect / status pill.

### 4. Email Management Components (`frontend/src/components/emails/`)
- [x] `EmailList.tsx`: Paginated table component.
- [x] `EmailRow.tsx`: Interactive row with Ethereal preview link and retry trigger.
- [x] `StatusBadge.tsx`: Color-coded status badge for email states.

### 5. Compose Components (`frontend/src/components/compose/`)
- [x] `RecipientChips.tsx`: Chip input for recipients with CSV drag-and-drop.
- [x] `SendLaterPopover.tsx`: Custom datetime picker for scheduled release.
- [x] `SmartTextarea.tsx`: Ghost-text inline autocomplete textarea.
- [x] `VoiceComposeBtn.tsx`: Speech-to-email generator button.

### 6. Widget Components (`frontend/src/components/widgets/`)
- [x] `SenderQuotaBars.tsx`: Real-time Redis usage progress bars per sender.

### 7. Client Libraries & State (`frontend/src/hooks/`, `lib/`, `types/`)
- [x] `useEmails.ts`, `useSenders.ts`, `useSearch.ts`, `useAuth.ts`: TanStack Query hooks.
- [x] `api.ts`: Fetch client with credentials.
- [x] `csvParser.ts`: PapaParse wrapper.
- [x] `types/index.ts`: Shared domain interfaces.

