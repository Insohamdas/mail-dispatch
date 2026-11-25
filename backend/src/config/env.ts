import { z } from 'zod';
import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.resolve(__dirname, '../../.env') });
dotenv.config({ path: path.resolve(__dirname, '../../../.env') });

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.coerce.number().default(4000),
  FRONTEND_URL: z.string().default('http://localhost:3000'),
  DATABASE_URL: z.string().default('postgresql://postgres:postgres@localhost:5432/mail_dispatch'),
  REDIS_URL: z.string().default('redis://localhost:6379'),
  ELASTICSEARCH_URL: z.string().default('http://localhost:9200'),
  ELASTICSEARCH_ENABLED: z.enum(['true', 'false']).default('true'),
  JWT_SECRET: z.string().default('dev-secret-change-me'),
  WORKER_CONCURRENCY: z.coerce.number().int().positive().default(5),
  QUEUE_OPERATOR_EMAILS: z.string().default(''),
  DEFAULT_MAX_EMAILS_PER_HOUR: z.coerce.number().default(50),
  DEFAULT_MIN_DELAY_MS: z.coerce.number().default(2000),
  GOOGLE_CLIENT_ID: z.string().optional().default('your-google-client-id'),
  GOOGLE_CLIENT_SECRET: z.string().optional().default('your-google-client-secret'),
  GOOGLE_CALLBACK_URL: z.string().default('http://localhost:4000/api/auth/google/callback'),
  SLACK_CLIENT_ID: z.string().optional().default('your-slack-client-id'),
  SLACK_CLIENT_SECRET: z.string().optional().default('your-slack-client-secret'),
  SLACK_REDIRECT_URI: z.string().default('http://localhost:4000/api/slack/callback'),
}).superRefine((settings, ctx) => {
  if (settings.NODE_ENV === 'production' && settings.JWT_SECRET.length < 32) {
    ctx.addIssue({ code: 'custom', path: ['JWT_SECRET'], message: 'Set a signing secret of at least 32 characters in production' });
  }
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('❌ Invalid environment variables:', parsed.error.format());
  process.exit(1);
}

export const env = parsed.data;
