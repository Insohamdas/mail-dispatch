import { spawn, ChildProcess } from 'child_process';
import path from 'path';
import { prisma } from '../src/config/prisma';
import { emailQueue } from '../src/queue/emailQueue';
import { scheduleBulkEmails } from '../src/services/scheduleService';
import { bootReconciler } from '../src/queue/bootReconciler';

async function runChaosTest() {
  console.log('Running 1,000-email load and crash recovery test...');

  const user = await prisma.user.upsert({
    where: { email: 'chaos-tester@reachinbox.test' },
    update: {},
    create: {
      googleId: 'chaos-tester-google-id',
      email: 'chaos-tester@reachinbox.test',
      name: 'Chaos Test Agent',
    },
  });

  const senders = await prisma.sender.findMany({ where: { isActive: true } });
  if (senders.length === 0) {
    console.error('No active senders found. Please run seed script first.');
    process.exit(1);
  }

  console.log(`Found ${senders.length} active senders for load distribution.`);

  const TOTAL_LEADS = 1000;
  const recipients = Array.from({ length: TOTAL_LEADS }, (_, i) => ({
    email: `lead_${Date.now()}_${i + 1}@sampleoutreach.com`,
    variables: {
      firstName: `Lead${i + 1}`,
      company: `Enterprise Inc ${i + 1}`,
    },
  }));

  const startTime = new Date(Date.now() + 500);

  const { campaign, scheduledCount } = await scheduleBulkEmails({
    userId: user.id,
    subject: 'Chaos Test: Scaled Outreach for {{firstName}}',
    bodyTemplate: 'Hi {{firstName}}, checking in on behalf of {{company}} regarding our scheduler.',
    recipients,
    startTime,
    delayBetweenMs: 100,
    hourlyLimit: 50,
  });

  console.log(`Campaign ${campaign.id} created with ${scheduledCount} scheduled emails.`);

  const workerFile = path.resolve(__dirname, '../src/worker.ts');
  const workerProc: ChildProcess = spawn('npx', ['tsx', workerFile], {
    stdio: 'inherit',
    env: { ...process.env, WORKER_CONCURRENCY: '10' },
  });

  const workerPid = workerProc.pid;
  console.log(`Worker started (PID: ${workerPid}). Running for 4 seconds...`);

  await new Promise((res) => setTimeout(res, 4000));

  if (workerPid) {
    console.log(`Simulating unexpected termination (SIGKILL PID: ${workerPid})...`);
    try {
      process.kill(workerPid, 'SIGKILL');
    } catch {}
  }

  await new Promise((res) => setTimeout(res, 2000));

  console.log('Running crash recovery reconciliation...');
  const recoveryReport = await bootReconciler();
  console.log('Recovery report:', recoveryReport);

  const allEmails = await prisma.email.findMany({
    where: { campaignId: campaign.id },
  });

  const countsByStatus = allEmails.reduce<Record<string, number>>((acc, em) => {
    acc[em.status] = (acc[em.status] || 0) + 1;
    return acc;
  }, {});

  console.log('Final email status breakdown:', countsByStatus);

  const totalAccountedFor = allEmails.length;
  console.log(`Total accounted emails: ${totalAccountedFor} / ${TOTAL_LEADS}`);

  if (totalAccountedFor !== TOTAL_LEADS) {
    console.error(`Mismatch in total emails: expected ${TOTAL_LEADS}, found ${totalAccountedFor}`);
    process.exit(1);
  }

  const sentEmails = allEmails.filter((e) => e.status === 'SENT');
  const messageIds = sentEmails.map((e) => e.messageId).filter(Boolean);
  const uniqueMessageIds = new Set(messageIds);

  if (messageIds.length !== uniqueMessageIds.size) {
    console.error('Duplicate message IDs detected among sent emails');
    process.exit(1);
  }

  console.log('Chaos and recovery test completed successfully.');
}

runChaosTest()
  .catch((err) => {
    console.error('Chaos test failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
    await emailQueue.close();
    process.exit(0);
  });
