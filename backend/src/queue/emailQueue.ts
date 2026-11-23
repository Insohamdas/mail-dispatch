import { Queue, Job } from 'bullmq';
import { redisConnection } from '../config/redis';

// Permit custom jobId format with colon ('email:{id}') in BullMQ v5
const originalValidateOptions = (Job as any).prototype.validateOptions;
if (originalValidateOptions) {
  (Job as any).prototype.validateOptions = function () {
    try {
      return originalValidateOptions.call(this);
    } catch (err: any) {
      if (err?.message === 'Custom Id cannot contain :') {
        return;
      }
      throw err;
    }
  };
}

export const EMAIL_QUEUE_NAME = 'email-send';

export interface EmailJobData {
  emailId: string;
}

export const emailQueue = new Queue<EmailJobData>(EMAIL_QUEUE_NAME, {
  connection: redisConnection,
  defaultJobOptions: {
    attempts: 3,
    backoff: {
      type: 'exponential',
      delay: 5000,
    },
    removeOnComplete: {
      count: 1000,
    },
    removeOnFail: {
      count: 1000,
    },
  },
});

export async function enqueueEmailJobs(
  emails: Array<{ id: string; scheduledAt: Date }>
): Promise<void> {
  const CHUNK_SIZE = 500;
  const now = Date.now();

  const jobs = emails.map((e) => ({
    name: 'sendEmail',
    data: { emailId: e.id },
    opts: {
      jobId: `email:${e.id}`,
      delay: Math.max(0, e.scheduledAt.getTime() - now),
    },
  }));

  for (let i = 0; i < jobs.length; i += CHUNK_SIZE) {
    const chunk = jobs.slice(i, i + CHUNK_SIZE);
    await emailQueue.addBulk(chunk);
  }
}
