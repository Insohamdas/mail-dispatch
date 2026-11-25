# Scheduler verification

The isolated suite passed on November 25, 2026. Its local SMTP server counts accepted messages independently of the database.

| Scenario | Observed result |
| --- | --- |
| Duplicate scheduling requests | 16 concurrent requests with one idempotency key created one campaign. |
| Restart before delivery | The API and Redis restarted with a delayed job pending. Its edited schedule, HTML, and attachment survived and the SMTP transaction started after its due time. |
| Concurrent delivery | Two workers at concurrency eight delivered 2,000 messages across eight senders with 2,000 distinct recipients and zero duplicates. |
| Shared sender quota | Three deliveries used the remaining slots. Six moved to the next UTC hour. |
| SMTP rejection and manual retry | Delivery reached FAILED after retries. Four simultaneous manual retry requests produced one successful retry. |
| Immediate restart after forced termination | Of 160 jobs, 152 were recorded SENT and eight were flagged FAILED for provider review. The SMTP sink had accepted all 160, with zero duplicate recipients. The replacement worker detected recent claims and resolved them without a second restart. |
| Missing Redis job | Startup recreated a pending job from PostgreSQL and it reached SMTP. |

An SMTP server can accept a message just before the worker dies. Treat an interrupted delivery as an unknown outcome and inspect the provider before retrying it.

## Repeat the isolated suite

Start from the repository root with backend dependencies installed. Use a fresh Compose project with the test ports available. The suite requires an empty test database and queue.

```sh
export ASSIGNMENT_PROJECT="mail-dispatch-audit-$(date +%s)"
docker compose -p "$ASSIGNMENT_PROJECT" -f tests/assignment.compose.yml up -d
cd backend
DATABASE_URL=postgresql://postgres:audit@127.0.0.1:15432/audit npx prisma migrate deploy
node --import tsx ../tests/assignment.cjs
cd ..
docker compose -p "$ASSIGNMENT_PROJECT" -f tests/assignment.compose.yml down
```

## Demo with Ethereal

Verified on November 25, 2026 with a fresh Ethereal sender in the isolated stack: the message was delayed until 20:29:10 IST, the worker restarted before it was due, and delivery was recorded at 20:29:14 IST. The Ethereal preview returned HTTP 200 and contained the expected subject, “Worker restart verification”.

To repeat the demo, sign in, select an Ethereal sender, and schedule one message two minutes ahead. Open Engine View and note its scheduled time and delayed queue state. Stop the worker, restart it with `npm run worker` in the backend directory, and refresh Engine View. After delivery, compare the original time with the sent time and open the Ethereal preview from the message detail page. The forced-termination suite above separately exercises interruption during SMTP.
