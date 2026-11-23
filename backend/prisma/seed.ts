process.env.ETHEREAL_CACHE = 'false';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function main() {
  const nodemailer = (await import('nodemailer')).default;
  let activeCount = await prisma.sender.count({ where: { isActive: true } });

  if (activeCount >= 3) {
    console.log(`Database already seeded with ${activeCount} active senders.`);
    const existing = await prisma.sender.findMany({
      select: {
        id: true,
        displayName: true,
        email: true,
        hourlyLimit: true,
        minDelayMs: true,
      },
    });
    console.table(existing);
    return;
  }

  while (activeCount < 3) {
    const testAccount = await nodemailer.createTestAccount();

    const existing = await prisma.sender.findUnique({
      where: { email: testAccount.user },
    });

    if (existing) {
      await sleep(1000);
      continue;
    }

    const sender = await prisma.sender.create({
      data: {
        email: testAccount.user,
        displayName: `Ethereal Sender ${activeCount + 1}`,
        smtpHost: testAccount.smtp.host,
        smtpPort: testAccount.smtp.port,
        smtpUser: testAccount.user,
        smtpPass: testAccount.pass,
        hourlyLimit: 50,
        minDelayMs: 2000,
        isActive: true,
      },
    });

    console.log(`Seeded sender: ${sender.displayName} (${sender.email})`);
    activeCount = await prisma.sender.count({ where: { isActive: true } });
    await sleep(500);
  }

  const allSenders = await prisma.sender.findMany({
    select: {
      id: true,
      displayName: true,
      email: true,
      hourlyLimit: true,
      minDelayMs: true,
    },
  });
  console.table(allSenders);
}

main()
  .catch((e) => {
    console.error('Seeding error:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
