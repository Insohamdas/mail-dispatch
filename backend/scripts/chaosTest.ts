import { spawn, ChildProcess } from 'child_process';
import path from 'path';
import { prisma } from '../src/config/prisma';
import { redisClient } from '../src/config/redis';
import { elasticsearchClient } from '../src/config/elasticsearch';
import { emailQueue } from '../src/queue/emailQueue';
import { scheduleBulkEmails } from '../src/services/scheduleService';
import { getSenderHourlyUsage } from '../src/rateLimiter';

async function runChaosTest() {
  const args = process.argv.slice(2);
  const getArg = (name: string, fallback: string): string => {
    const prefix = `--${name}=`;
    const found = args.find((a) => a.startsWith(prefix));
    return found ? found.slice(prefix.length) : fallback;
  };
  const hasFlag = (name: string): boolean => args.includes(`--${name}`);

  const count = parseInt(getArg('count', '1000'), 10);
  const hourlyLimit = parseInt(getArg('hourlyLimit', '5'), 10);
  const delayMs = parseInt(getArg('delayMs', '1000'), 10);
  const cleanup = hasFlag('cleanup');

  console.log('===============================================================');
  console.log('🔥 Mail Dispatch Chaos & Crash Recovery Test');
  console.log(`Config: count=${count}, hourlyLimit=${hourlyLimit}, delayMs=${delayMs}, cleanup=${cleanup}`);
  console.log('===============================================================\n');

  console.log('[Step 1/6] Verifying test user, active senders, and resetting Redis rate-limit counters...');
  const user = await prisma.user.upsert({
    where: { email: 'chaos-tester@mail-dispatch.test' },
    update: {},
    create: {
      googleId: 'chaos-tester-google-id',
      email: 'chaos-tester@mail-dispatch.test',
      name: 'Chaos Test Agent',
    },
  });

  const senders = await prisma.sender.findMany({ where: { isActive: true } });
  if (senders.length === 0) {
    console.error('❌ No active senders found. Please run "npm run prisma:seed" first.');
    process.exit(1);
  }
  console.log(`✓ Active senders found: ${senders.length} (${senders.map((s) => s.email).join(', ')})`);

  const keysToDelete = await redisClient.keys('rl:*');
  const nextSendKeys = await redisClient.keys('next_send:*');
  const allRateKeys = [...keysToDelete, ...nextSendKeys];
  if (allRateKeys.length > 0) {
    await redisClient.del(...allRateKeys);
    console.log(`✓ Cleared ${allRateKeys.length} existing Redis rate-limit keys.`);
  } else {
    console.log('✓ Redis rate-limit counters clean.');
  }

  console.log(`\n[Step 2/6] Bulk-scheduling ${count} emails across ${senders.length} senders...`);
  const recipients = Array.from({ length: count }, (_, i) => ({
    email: `chaos_${Date.now()}_lead${i + 1}@mail-dispatch.test`,
    variables: {
      firstName: `Lead${i + 1}`,
      company: `VentureCo ${i + 1}`,
    },
  }));

  const startTime = new Date(Date.now() + 100);
  const t0 = Date.now();
  const { campaign, scheduledCount } = await scheduleBulkEmails({
    userId: user.id,
    subject: 'System Resilience Check for {{firstName}}',
    bodyTemplate: 'Hi {{firstName}}, testing crash resilience and rate limits for {{company}}.',
    recipients,
    startTime,
    delayBetweenMs: delayMs,
    hourlyLimit,
  });
  const ingestionLatencyMs = Date.now() - t0;

  console.log(`✓ Ingestion complete: Campaign ID ${campaign.id}`);
  console.log(`  - Scheduled: ${scheduledCount} emails`);
  console.log(`  - Ingestion Latency: ${ingestionLatencyMs}ms total (${(ingestionLatencyMs / Math.max(1, scheduledCount)).toFixed(2)}ms / email)`);

  const distribution = await prisma.email.groupBy({
    by: ['senderId'],
    where: { campaignId: campaign.id },
    _count: { id: true },
  });
  console.log('  - Round-robin sender distribution:');
  for (const dist of distribution) {
    const sender = senders.find((s) => s.id === dist.senderId);
    console.log(`    • ${sender?.email || dist.senderId}: ${dist._count.id} emails`);
  }

  console.log('\n[Step 3/6] Spawning standalone BullMQ worker child process...');
  const workerFile = path.resolve(__dirname, '../src/worker.ts');
  const worker1: ChildProcess = spawn('npx', ['tsx', workerFile], {
    stdio: ['ignore', 'pipe', 'pipe'],
    env: { ...process.env, WORKER_CONCURRENCY: '5' },
  });

  worker1.stdout?.on('data', (d) => {
    const str = d.toString().trim();
    if (str) console.log(`[Worker-1] ${str}`);
  });
  worker1.stderr?.on('data', (d) => {
    const str = d.toString().trim();
    if (str) console.error(`[Worker-1 ERR] ${str}`);
  });

  const targetSent = Math.min(2, count);
  console.log(`Waiting for at least ${targetSent} email(s) to transition to SENT before SIGKILL...`);
  const waitStart = Date.now();
  let currentSent = 0;
  while (Date.now() - waitStart < 30000) {
    currentSent = await prisma.email.count({
      where: { campaignId: campaign.id, status: 'SENT' },
    });
    if (currentSent >= targetSent) break;
    await new Promise((r) => setTimeout(r, 400));
  }

  console.log(`\n💥 Chaos Trigger: Detected ${currentSent} SENT emails.`);
  console.log(`Forcefully killing Worker-1 (PID: ${worker1.pid}) with SIGKILL (kill -9) mid-flight!`);
  if (worker1.pid) {
    try {
      process.kill(worker1.pid, 'SIGKILL');
    } catch {}
    try {
      worker1.kill('SIGKILL');
    } catch {}
  }

  console.log('\n[Step 4/6] Waiting 2 seconds in crashed state before spawning recovery worker...');
  await new Promise((r) => setTimeout(r, 2000));

  console.log('Spawning fresh recovery worker (triggering bootReconciler)...');
  const worker2: ChildProcess = spawn('npx', ['tsx', workerFile], {
    stdio: ['ignore', 'pipe', 'pipe'],
    env: { ...process.env, WORKER_CONCURRENCY: '5', RECONCILE_STALE_MS: '1500' },
  });

  worker2.stdout?.on('data', (d) => {
    const str = d.toString().trim();
    if (str) console.log(`[Recovery-Worker] ${str}`);
  });
  worker2.stderr?.on('data', (d) => {
    const str = d.toString().trim();
    if (str) console.error(`[Recovery-Worker ERR] ${str}`);
  });

  console.log('Recovery worker running for 8 seconds to process & reschedule queue...');
  await new Promise((r) => setTimeout(r, 8000));

  console.log('Stopping recovery worker cleanly with SIGTERM...');
  if (worker2.pid) {
    worker2.kill('SIGTERM');
  }
  await new Promise((r) => setTimeout(r, 2000));

  console.log('\n[Step 5/6] Auditing database, Redis, and BullMQ states...');
  const allEmails = await prisma.email.findMany({
    where: { campaignId: campaign.id },
    select: {
      id: true,
      recipient: true,
      status: true,
      messageId: true,
      senderId: true,
    },
  });

  const totalAccounted = allEmails.length;
  const uniqueRecipients = new Set(allEmails.map((e) => e.recipient));
  const noDuplicateRecipients = totalAccounted === uniqueRecipients.size;

  const sentEmails = allEmails.filter((e) => e.status === 'SENT');
  const sentMessageIds = sentEmails.map((e) => e.messageId).filter(Boolean);
  const uniqueSentMessages = new Set(sentMessageIds);
  const noDuplicateSent = sentMessageIds.length === uniqueSentMessages.size;
  const zeroDuplicatesPass = noDuplicateRecipients && noDuplicateSent;

  const statusBreakdown = allEmails.reduce<Record<string, number>>((acc, em) => {
    acc[em.status] = (acc[em.status] || 0) + 1;
    return acc;
  }, {});

  const pendingEmails = allEmails.filter((e) =>
    ['SCHEDULED', 'RATE_LIMITED'].includes(e.status)
  );
  let jobsInQueueCount = 0;
  for (const pe of pendingEmails) {
    const job = await emailQueue.getJob(`email:${pe.id}`);
    if (job) jobsInQueueCount++;
  }

  const zeroLostJobsPass =
    totalAccounted === count && jobsInQueueCount === pendingEmails.length;

  let rateLimitsPass = true;
  const usageReport: Record<string, number> = {};
  for (const s of senders) {
    const usage = await getSenderHourlyUsage(s.id);
    usageReport[s.email] = usage;
    if (usage > hourlyLimit) {
      rateLimitsPass = false;
    }
  }

  console.log('\n===============================================================');
  console.log('                   📊 CHAOS TEST REPORT                        ');
  console.log('===============================================================');
  console.table([
    {
      Assertion: 'Zero Duplicates',
      Target: `${count} unique recipients, 0 duplicate sends`,
      Actual: `${uniqueRecipients.size} unique recipients, ${sentEmails.length} sent (${uniqueSentMessages.size} unique msg IDs)`,
      Result: zeroDuplicatesPass ? 'PASS ✅' : 'FAIL ❌',
    },
    {
      Assertion: 'Zero Lost Jobs',
      Target: `${count} accounted across DB and BullMQ`,
      Actual: `${totalAccounted}/${count} in DB (SENT:${statusBreakdown['SENT'] || 0}, RATE_LIMITED:${statusBreakdown['RATE_LIMITED'] || 0}, SCHEDULED:${statusBreakdown['SCHEDULED'] || 0}, FAILED:${statusBreakdown['FAILED'] || 0}), ${jobsInQueueCount}/${pendingEmails.length} in BullMQ`,
      Result: zeroLostJobsPass ? 'PASS ✅' : 'FAIL ❌',
    },
    {
      Assertion: 'Rate Limits Respected',
      Target: `Max ${hourlyLimit} emails/hour per sender`,
      Actual: Object.entries(usageReport)
        .map(([email, used]) => `${email.split('@')[0]}: ${used}/${hourlyLimit}`)
        .join(', '),
      Result: rateLimitsPass ? 'PASS ✅' : 'FAIL ❌',
    },
  ]);

  if (cleanup) {
    console.log('\n[Step 6/6] Cleanup flag (--cleanup) detected. Removing test artifacts...');
    for (const em of allEmails) {
      const job = await emailQueue.getJob(`email:${em.id}`);
      if (job) {
        await job.remove().catch(() => {});
      }
    }

    try {
      await elasticsearchClient.deleteByQuery({
        index: 'emails',
        body: {
          query: {
            term: { campaignId: campaign.id },
          },
        },
      });
    } catch {}

    await prisma.email.deleteMany({ where: { campaignId: campaign.id } });
    await prisma.campaign.delete({ where: { id: campaign.id } });

    const testRateKeys = await redisClient.keys('rl:*');
    const testNextSendKeys = await redisClient.keys('next_send:*');
    const delKeys = [...testRateKeys, ...testNextSendKeys];
    if (delKeys.length > 0) {
      await redisClient.del(...delKeys);
    }
    console.log('✓ Cleaned up test campaign, emails, BullMQ jobs, ES docs, and Redis keys.');
  } else {
    console.log('\n[Step 6/6] Preserved test records in database & BullMQ. (Run with --cleanup to auto-remove).');
  }

  const overallSuccess = zeroDuplicatesPass && zeroLostJobsPass && rateLimitsPass;
  if (!overallSuccess) {
    console.error('\n❌ Chaos test failed one or more assertions.');
    process.exit(1);
  } else {
    console.log('\n🎉 ALL CHAOS & RECOVERY ASSERTIONS PASSED!');
  }
}

runChaosTest()
  .catch((err) => {
    console.error('Fatal chaos test error:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
    await emailQueue.close();
    await redisClient.quit();
    process.exit(0);
  });
