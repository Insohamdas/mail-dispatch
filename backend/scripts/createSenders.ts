import { PrismaClient } from '@prisma/client';
import nodemailer from 'nodemailer';

const prisma = new PrismaClient();

async function createSender(name: string, hourlyLimit: number, minDelayMs: number) {
  try {
    const testAccount = await nodemailer.createTestAccount();
    const sender = await prisma.sender.create({
      data: {
        email: testAccount.user,
        displayName: name,
        smtpHost: testAccount.smtp.host,
        smtpPort: testAccount.smtp.port,
        smtpUser: testAccount.user,
        smtpPass: testAccount.pass,
        hourlyLimit,
        minDelayMs,
        isActive: true,
      },
    });
    console.log(`Created sender: ${sender.displayName} (${sender.email})`);
    return sender;
  } catch (error) {
    console.error(`Failed to create sender ${name}:`, error);
    throw error;
  }
}

async function run() {
  const count = Number(process.argv[2]) || 1;
  console.log(`Creating ${count} Ethereal sender(s)...`);
  for (let i = 1; i <= count; i++) {
    await createSender(`Sender-${Date.now().toString().slice(-4)}`, 50, 2000);
  }
}

run()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
