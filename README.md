# Mail Dispatch

Mail Dispatch schedules personalized email from a Next.js dashboard. Express records one delivery per recipient in PostgreSQL. A separate BullMQ worker sends each message when its scheduled time, sender quota, and spacing rules allow. The default setup uses Ethereal Email, so you can inspect the message and its attachments without delivering mail to a real inbox.

[Run locally](#run-locally) · [Environment](#environment) · [Architecture](#architecture) · [Implemented features](#implemented-features) · [Production release gates](#production-release-gates)

## Run locally

Use Node.js 24, npm, and Docker with Compose v2. Start in the repository root. Docker runs PostgreSQL 16, Redis 7, and Elasticsearch 8. The API, worker, and frontend each run in their own terminal.

### 1. Start the data services

```sh
docker compose up -d --wait
docker compose ps
```

If you already have a local PostgreSQL volume, set `POSTGRES_DB` in the root `.env` to the database named in your existing `DATABASE_URL` before recreating the containers. Keep the same volume and database URL to retain your data.

All three services should report healthy. Local Compose publishes PostgreSQL on port 5432, Redis on 6379, and Elasticsearch on 9200. Use this configuration on a trusted development machine.

### 2. Configure sign-in and the browser

```sh
cp -n .env.example backend/.env
```

Edit `backend/.env`. Create a Google OAuth **Web application** client, register the exact redirect URI below, and enter its client ID and secret. If your Google consent configuration limits sign-in to test users, add the account you will use. The dashboard’s **Login with Google** button needs these credentials. [Google Cloud credentials](https://console.cloud.google.com/apis/credentials)

```dotenv
GOOGLE_CLIENT_ID=your-client-id
GOOGLE_CLIENT_SECRET=your-client-secret
GOOGLE_CALLBACK_URL=http://localhost:4000/api/auth/google/callback
FRONTEND_URL=http://localhost:3000
```

Generate a signing secret with `openssl rand -hex 32` and use its output for `JWT_SECRET`. The browser defaults to the local API. To configure it explicitly, put the following line in `frontend/.env.local` and restart Next.js after editing it.

```dotenv
NEXT_PUBLIC_API_URL=http://localhost:4000
```

### 3. Apply the schema and provision Ethereal senders

```sh
cd backend
npm ci
npx prisma generate
npx prisma migrate deploy
npm run prisma:seed
```

The seed calls Nodemailer’s Ethereal account service until the database has three active senders. It prints their addresses and stores each account’s SMTP host, port, username, and password in PostgreSQL. Each new sender starts with **50 emails per hour** and **2 seconds between reservations**. Running the seed again with three active senders leaves those accounts in place. Provisioning needs outbound HTTPS, and the worker needs outbound SMTP access to the returned host and port. No SMTP environment variables or manual Ethereal sign-up are required. [Sender seed](backend/prisma/seed.ts)

### 4. Start the app

Open three terminals, each starting in the repository root.

| Terminal | Command | What it runs |
| --- | --- | --- |
| 1 | `cd backend && npm run dev` | Express API on port 4000 |
| 2 | `cd backend && npm run worker` | BullMQ consumer for the `email-send` queue |
| 3 | `cd frontend && npm ci && npm run dev` | Next.js on port 3000. On subsequent starts, use `npm run dev` from this directory. |

Open [Mail Dispatch](http://localhost:3000). Check [API health](http://localhost:4000/health) for PostgreSQL, Redis, and Elasticsearch. HTTP 200 means all three responded. The endpoint returns 503 and names the unhealthy service otherwise. Worker and SMTP health require a delivery check.

### 5. Verify a delivery

1. Sign in, open **Compose**, and select a seeded sender. Enter `reader@example.com`, a recognizable subject, and a short message. Attach a small text file.
2. Open **Send Later**, choose **In 2 minutes**, confirm the time, and submit. Find the message in **Scheduled**. The scheduled time is the earliest eligible send time.
3. After the worker processes it, open the message in **Sent**. Preview the attachment, then select **Open Ethereal preview** to inspect the captured SMTP message and its attachment. Ethereal captures mail addressed to any recipient. Its preview is the delivery check for this setup.

To stop local development, press Ctrl+C in each application terminal and run `docker compose stop` from the root. Named volumes retain the data. Repeat steps 1 and 4 to resume.

## Environment

For local development, keep the backend settings in `backend/.env`. The backend environment loader also checks the root `.env` as a fallback. Set only public browser configuration in `frontend/.env.local`. Next.js embeds `NEXT_PUBLIC_API_URL` when it builds the frontend. [Example environment](.env.example) · [Backend configuration](backend/src/config/env.ts)

| Setting | Local value or purpose |
| --- | --- |
| `DATABASE_URL` | `postgresql://postgres:postgres@localhost:5432/mail_dispatch` for the local Compose database |
| `REDIS_URL` | `redis://localhost:6379` for jobs, sender counters, and OAuth state |
| `ELASTICSEARCH_URL` | `http://localhost:9200` for search |
| `PORT` / `FRONTEND_URL` | `4000` / `http://localhost:3000` for the API listener, allowed browser origin, and login redirect |
| `NEXT_PUBLIC_API_URL` | `http://localhost:4000` in the frontend. Supply the origin without an `/api` suffix. |
| `JWT_SECRET` / `NODE_ENV` | Use a private signing secret. Production mode enables secure session cookies and requires HTTPS for browser sign-in. |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_CALLBACK_URL` | Web-client credentials and the registered API callback from step 2 |
| `WORKER_CONCURRENCY` | `5` simultaneous jobs per worker process by default |
| `RECONCILE_STALE_MS` | `120000` by default. Worker startup uses this age to identify interrupted sends. |
| `DEFAULT_MAX_EMAILS_PER_HOUR`, `DEFAULT_MIN_DELAY_MS` | The example declares `50` and `2000`. The seed sets its own values. Change the stored sender settings or campaign settings to affect scheduling. |
| `SLACK_CLIENT_ID`, `SLACK_CLIENT_SECRET`, `SLACK_REDIRECT_URI` | Slack quota alerts. Enable Incoming Webhooks and register the API's HTTPS `/api/slack/callback` URL in Slack. Use the same API origin in `NEXT_PUBLIC_API_URL`. |
| `QUEUE_OPERATOR_EMAILS` | Comma-separated Google account email addresses allowed to open Engine View, Bull Board, and queue-wide operations. Leave blank to deny queue-wide access. |

## Architecture

```text
Next.js dashboard ──► Express API ──► PostgreSQL   campaigns, messages, attachments
                           │              ▲
                           ▼              │ claim and record outcome
                     Redis / BullMQ ──► Worker ──► SMTP sender
                     delays and quota      │
                                           └──► Ethereal preview for test mail
```

The API and worker also update Elasticsearch asynchronously. Search can lag behind the message details stored in PostgreSQL.

### Scheduling a campaign

1. The API normalizes and deduplicates recipient addresses, expands template fields such as `{{firstName}}`, and assigns the selected sender. When the API receives no sender ID, it distributes recipients across active senders in round-robin order.
2. For each sender, the scheduler starts at the requested time or the current time, whichever is later. It spaces planned deliveries and moves overflow into the next hourly window. It commits the campaign, shared attachment bytes, and individual email rows in one PostgreSQL transaction.
3. After commit, it enqueues delayed jobs in batches of 500 with the ID `email:<emailId>`. Jobs carry the email ID. At execution, the worker reads the current database schedule, reserves sender capacity, and conditionally claims a pending row as `SENDING`.
4. The worker sends the latest message and attachments using a pooled Nodemailer connection. On success it saves `SENT`, the send timestamp, SMTP message ID, and any Ethereal preview URL. Ordinary processing errors have up to three attempts with exponential backoff starting at five seconds. [Scheduler](backend/src/services/scheduleService.ts) · [Queue](backend/src/queue/emailQueue.ts) · [Worker](backend/src/queue/emailWorker.ts)

### Restart and recovery

| Event | What happens |
| --- | --- |
| API or frontend restarts | Committed campaigns and message history remain in PostgreSQL. A running worker can continue consuming queued jobs. |
| Worker is offline when a job becomes due | Redis retains the job. A worker processes it when available, subject to the sender’s current limits. |
| Redis restarts with its volume intact | Redis reloads its append-only file. Compose uses `appendfsync everysec`, so a host crash can lose recent writes since the last flush. |
| PostgreSQL commit succeeds but enqueue is interrupted | At worker startup, reconciliation finds `SCHEDULED` and `RATE_LIMITED` rows with missing job IDs and recreates their jobs using the stored timestamps. |
| Worker stops during SMTP delivery | The worker checks pre-existing `SENDING` rows for stale or missing claim timestamps and checks whether another worker holds the job lock. A quick restart schedules follow-up checks for pre-existing claims. Only an expired claim without a BullMQ lock can be marked failed. Check the provider before retrying because SMTP may already have accepted the message. |

Reconciliation runs at worker startup. It restores missing pending jobs from PostgreSQL. Losing Redis entirely also loses the current hourly counters and spacing pointers, which reconciliation does not reconstruct. Database claims reduce duplicate processing, but SMTP acceptance and the final database update are separate operations. [Startup reconciler](backend/src/queue/bootReconciler.ts) · [Local volume configuration](docker-compose.yml)

### Rate limiting and concurrency

The **hourly cap** is the lower of the campaign and sender limits. The **spacing interval** is the larger of their two delays. For example, a campaign requesting 100 emails/hour at one-second intervals still uses a sender’s 50/hour cap and two-second spacing setting.

All workers share a Redis counter for each sender and fixed UTC hour, plus that sender’s next available slot. A Lua script checks and updates both atomically. If the next slot is in the future, the job waits. When the hour is full, the worker records `RATE_LIMITED` and delays the job until the next UTC hour plus up to five seconds of jitter. These deferrals preserve the ordinary retry budget. A worker that reserves quota but loses the database claim refunds the hourly count. [Reservation script](backend/src/rateLimiter/reserveSlotAndQuota.lua)

`WORKER_CONCURRENCY=5` lets one worker process handle five jobs at once. Two such processes can handle ten in flight while sharing the same sender counters. More workers can serve more independent senders in parallel. A single sender remains subject to its quota and spacing rules.

### Slack quota alerts

In the dashboard sidebar, select **Connect Slack**, choose a channel, and authorize the app. Mail Dispatch posts to that channel when a job for your account takes the sender's final hourly slot or is deferred because the sender has already reached its cap. Alerts are deduplicated per connection, sender, and UTC hour. Use the disconnect button beside the channel to stop alerts. Reconnecting lets you choose a new channel immediately. [Slack incoming webhook setup](https://docs.slack.dev/messaging/sending-messages-using-incoming-webhooks/)

For a live demo, use a connected test Slack channel and a fresh test sender with an hourly limit of one. Schedule one email through that sender with a campaign limit of at least one. Once the worker claims the email, check Slack for **Sender Hourly Limit Reached**. The alert includes the sender, hourly cap, and reset time.

## Implemented features

| Layer | Area | Available behavior |
| --- | --- | --- |
| Backend | Scheduler | Immediate and delayed campaigns, per-recipient personalization, sender selection, round-robin allocation, pending-message edits and rescheduling |
| Backend | Persistence | Transactional campaign storage, shared attachment storage, per-email delivery history, durable Redis queue, startup reconciliation |
| Backend | Rate limiting | Per-sender UTC-hour counters, minimum spacing, quota refunds on lost claims, optional Slack quota alerts |
| Backend | Concurrency | Configurable BullMQ workers, conditional database claims, pooled SMTP connections, bounded retries |
| Backend | API and operations | Google OAuth and HTTP-only session cookies, authenticated message and attachment access, Elasticsearch search, dependency health, queue telemetry and Bull Board |
| Frontend | Login and dashboard | Google sign-in, session-aware dashboard, Scheduled and Sent tables, pagination, search, and message detail view |
| Frontend | Compose | Sender picker, typed recipients, CSV/TXT import, rich-text formatting, attachments, send now or later, date/time picker and quick presets |
| Frontend | Message actions | Star and delete, edit pending messages and their delivery times, inspect failed sends, retry and open Ethereal previews when available |
| Frontend | Attachments and operations | Image, text, and PDF previews with download support. Engine View shows queue state and job details. |

## Production release gates

The production Compose file uses compiled API and worker entry points and binds the web services to the host loopback interface for the reverse proxy. Complete these checks before exposing a deployment.

| Gate | Release check |
| --- | --- |
| Process startup | Apply schema migrations before starting the API and worker. Check `/health` and verify a test delivery to confirm the worker can load the bundled Lua files. |
| Service addresses and schema | Provide `NEXT_PUBLIC_API_URL` at build time and register the public HTTPS OAuth callbacks. Verify the reverse proxy serves both the dashboard and API. |
| Access control | Set `QUEUE_OPERATOR_EMAILS` and verify anonymous accounts and signed-in non-operators cannot access queue-wide operations through the deployed reverse proxy. |
| Credentials and storage | Replace sample database and JWT secrets. Restrict access to database volumes and backups, which contain sender SMTP credentials, message bodies, and attachments. Keep Redis and Elasticsearch on a private network. Verify a backup restore. |
| Delivery acceptance | Use Ethereal for staging. For real delivery, provision an active sender with your provider’s SMTP credentials and verified sender address. Check a scheduled send, attachment, and provider acceptance in the target environment. |
| Recovery and capacity | Rehearse a worker restart with pending jobs, verify per-sender limits under concurrent load, and monitor queue age, worker failures, and SMTP errors alongside API health. |

The assignment audit includes a reproducible integration and load suite. It starts against fresh test services, uses a local SMTP sink, and checks Redis persistence, shared sender quotas, and worker crash recovery. [Assignment readiness report](docs/ASSIGNMENT_READINESS.md)

## License

MIT

### Google VM with an ngrok domain

On the VM, use Docker Compose v2 and the checkout containing `deploy/ngrok-vm.sh`. For a fresh install, copy `deploy/ngrok.env.example` to `.env.production` with `install -m 600 deploy/ngrok.env.example .env.production`. For an existing production install, edit the existing file and preserve its database credentials, JWT secret, Compose project name and volumes.

Set `NGROK_DOMAIN` to your assigned hostname without a scheme or path and store the agent token in `NGROK_AUTHTOKEN`. Fill in the database and OAuth settings. Generate a fresh signing secret for new installations with `openssl rand -hex 32`. Register `https://<NGROK_DOMAIN>/api/auth/google/callback` with Google and, if using Slack, `https://<NGROK_DOMAIN>/api/slack/callback` with Slack.

Run `./deploy/ngrok-vm.sh`. It builds the apps for the public origin, migrates PostgreSQL, provisions any missing Ethereal senders, and starts the stack. The tunnel connects outbound from the VM. Verify `https://<NGROK_DOMAIN>/health`, then sign in at the same hostname and inspect Engine View. This setup uses the container gateway and does not require the host Caddy/firewall installation script.
