import crypto from 'crypto';
import { Sender } from '@prisma/client';
import { prisma } from '../config/prisma';
import { enqueueEmailJobs } from '../queue/emailQueue';
import { bulkIndexEmails } from '../search/searchService';
import { getHourWindow, getNextHourStartMs } from '../rateLimiter';
import { escapeEmailHtml, sanitizeEmailBody } from '../mail/formatEmailBody';

export interface RecipientInput {
  email: string;
  variables?: Record<string, string>;
}

export interface ScheduleCampaignParams {
  userId: string;
  subject: string;
  bodyTemplate: string;
  bodyHtmlTemplate?: string;
  recipients: RecipientInput[];
  startTime: Date;
  delayBetweenMs: number;
  hourlyLimit: number;
  senderId?: string;
  attachments?: { filename: string; content: Buffer; contentType?: string }[];
}

export interface ScheduleCampaignResult {
  campaignId: string;
  totalScheduled: number;
  sendersUsed: number;
  firstScheduledAt: Date | null;
  lastScheduledAt: Date | null;
  campaign: { id: string };
  scheduledCount: number;
}

interface SenderScheduleState {
  sender: Sender;
  cursorMs: number;
  currentHourBucket: string;
  countInBucket: number;
}

function interpolate(
  template: string,
  vars: Record<string, string> = {},
  render: (value: string) => string = String
): string {
  return template.replace(/\{\{\s*([a-zA-Z0-9_-]+)\s*\}\}/g, (_, key) => {
    return Object.hasOwn(vars, key) ? render(vars[key]) : '';
  });
}

export async function scheduleCampaign(
  params: ScheduleCampaignParams
): Promise<ScheduleCampaignResult> {
  const {
    userId,
    subject,
    bodyTemplate,
    bodyHtmlTemplate,
    recipients,
    startTime,
    delayBetweenMs,
    hourlyLimit,
    senderId,
    attachments,
  } = params;

  const seenEmails = new Set<string>();
  const uniqueRecipients: RecipientInput[] = [];

  for (const r of recipients) {
    if (!r.email) continue;
    const normalized = r.email.trim().toLowerCase();
    if (!normalized || seenEmails.has(normalized)) continue;
    seenEmails.add(normalized);
    uniqueRecipients.push({
      email: normalized,
      variables: r.variables || {},
    });
  }

  if (uniqueRecipients.length === 0) {
    throw new Error('At least one valid, non-duplicate recipient email is required.');
  }

  let selectedSenders: Sender[] = [];
  if (senderId) {
    const sender = await prisma.sender.findFirst({
      where: { id: senderId, isActive: true },
    });
    if (!sender) {
      throw new Error(`Specified sender ${senderId} was not found or is inactive.`);
    }
    selectedSenders = [sender];
  } else {
    selectedSenders = await prisma.sender.findMany({
      where: { isActive: true },
      orderBy: { displayName: 'asc' },
    });
  }

  if (selectedSenders.length === 0) {
    throw new Error('No active senders available for scheduling.');
  }

  const senderStates = new Map<string, SenderScheduleState>();
  const baseStartMs = Math.max(Date.now(), new Date(startTime).getTime());

  for (const s of selectedSenders) {
    const startObj = new Date(baseStartMs);
    senderStates.set(s.id, {
      sender: s,
      cursorMs: baseStartMs,
      currentHourBucket: getHourWindow(startObj),
      countInBucket: 0,
    });
  }

  const emailsToCreate: Array<{
    id: string;
    campaignId: string;
    senderId: string;
    recipient: string;
    subject: string;
    body: string;
    bodyHtml: string | null;
    status: 'SCHEDULED';
    scheduledAt: Date;
  }> = [];

  const tempCampaignId = 'cmp_' + crypto.randomUUID().replace(/-/g, '').slice(0, 20);
  const formattedTemplate = bodyHtmlTemplate ? sanitizeEmailBody(bodyHtmlTemplate) : '';

  for (let i = 0; i < uniqueRecipients.length; i++) {
    const item = uniqueRecipients[i];
    const sender = selectedSenders[i % selectedSenders.length];
    const state = senderStates.get(sender.id)!;

    const effectiveDelay = Math.max(delayBetweenMs, sender.minDelayMs);
    const effectiveLimit = Math.min(hourlyLimit, sender.hourlyLimit);

    const cursorDate = new Date(state.cursorMs);
    const cursorBucket = getHourWindow(cursorDate);
    if (cursorBucket !== state.currentHourBucket) {
      state.currentHourBucket = cursorBucket;
      state.countInBucket = 0;
    }

    if (state.countInBucket >= effectiveLimit) {
      state.cursorMs = getNextHourStartMs(new Date(state.cursorMs));
      state.currentHourBucket = getHourWindow(new Date(state.cursorMs));
      state.countInBucket = 0;
    }

    const scheduledAt = new Date(state.cursorMs);
    state.countInBucket++;
    state.cursorMs += effectiveDelay;

    const emailId = 'em_' + crypto.randomUUID().replace(/-/g, '').slice(0, 20);
    const interpolatedSubject = interpolate(subject, item.variables);
    const interpolatedBody = interpolate(bodyTemplate, item.variables);

    emailsToCreate.push({
      id: emailId,
      campaignId: tempCampaignId,
      senderId: sender.id,
      recipient: item.email,
      subject: interpolatedSubject,
      body: interpolatedBody,
      bodyHtml: formattedTemplate ? interpolate(formattedTemplate, item.variables, escapeEmailHtml) : null,
      status: 'SCHEDULED',
      scheduledAt,
    });
  }

  const CHUNK_SIZE = 500;
  let finalCampaignId = tempCampaignId;

  await prisma.$transaction(async (tx) => {
    const campaign = await tx.campaign.create({
      data: {
        id: tempCampaignId,
        userId,
        subject,
        bodyTemplate,
        startTime: new Date(baseStartMs),
        delayBetweenMs,
        hourlyLimit,
        totalLeads: uniqueRecipients.length,
        attachments: attachments?.length ? { createMany: { data: attachments } } : undefined,
      },
    });
    finalCampaignId = campaign.id;

    for (let i = 0; i < emailsToCreate.length; i += CHUNK_SIZE) {
      const chunk = emailsToCreate.slice(i, i + CHUNK_SIZE);
      await tx.email.createMany({
        data: chunk,
        skipDuplicates: true,
      });
    }
  });

  await enqueueEmailJobs(
    emailsToCreate.map((e) => ({
      id: e.id,
      scheduledAt: e.scheduledAt,
    }))
  );

  const senderEmailMap = new Map(selectedSenders.map((s) => [s.id, s.email]));
  bulkIndexEmails(
    emailsToCreate.map((e) => ({
      id: e.id,
      userId,
      campaignId: finalCampaignId,
      senderEmail: senderEmailMap.get(e.senderId) || '',
      recipient: e.recipient,
      subject: e.subject,
      body: e.body,
      status: 'SCHEDULED',
      scheduledAt: e.scheduledAt,
    }))
  ).catch(() => {});

  const firstScheduledAt = emailsToCreate.length > 0 ? emailsToCreate[0].scheduledAt : null;
  const lastScheduledAt =
    emailsToCreate.length > 0
      ? emailsToCreate[emailsToCreate.length - 1].scheduledAt
      : null;

  return {
    campaignId: finalCampaignId,
    totalScheduled: emailsToCreate.length,
    sendersUsed: selectedSenders.length,
    firstScheduledAt,
    lastScheduledAt,
    campaign: { id: finalCampaignId },
    scheduledCount: emailsToCreate.length,
  };
}

export const scheduleBulkEmails = scheduleCampaign;
