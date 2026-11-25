export type EmailStatus = 'SCHEDULED' | 'RATE_LIMITED' | 'SENDING' | 'SENT' | 'FAILED';

export interface User {
  isQueueOperator?: boolean;
  id: string;
  email: string;
  name: string;
  avatarUrl?: string | null;
  googleId?: string;
  slackIntegration?: SlackStatus | null;
}

export interface Sender {
  id: string;
  displayName: string;
  email: string;
  smtpHost?: string;
  hourlyLimit?: number;
  minDelayMs?: number;
}

export interface EmailItem {
  id: string;
  recipient: string;
  subject: string;
  body: string;
  bodySnippet?: string;
  status: EmailStatus;
  starred?: boolean;
  scheduledAt: string;
  sentAt?: string | null;
  previewUrl?: string | null;
  errorMessage?: string | null;
  sender?: Sender;
  senderEmail?: string;
  campaignId?: string;
  senderId?: string;
}

export type Email = EmailItem;

export type EmailUpdate =
  | { starred: boolean }
  | { recipient: string; subject: string; scheduledAt?: string; body?: { text: string; html: string } };

export interface EmailDetail extends EmailItem {
  bodyHtml?: string | null;
  campaignId: string;
  senderId: string;
  campaign?: {
    id: string;
    subject: string;
    bodyTemplate: string;
    delayBetweenMs: number;
    hourlyLimit: number;
    createdAt?: string;
    attachments?: { id: string; filename: string; contentType?: string | null }[];
  };
}

export interface PaginatedEmailsResponse {
  emails: EmailItem[];
  items?: EmailItem[];
  pagination: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
  counts: {
    scheduled: number;
    sent: number;
  };
}

export interface SearchEmailsResponse {
  items: EmailItem[];
  hits?: EmailItem[];
  total: number;
  tookMs: number;
}

export type SearchResult = SearchEmailsResponse;

export interface SenderQuota {
  id: string;
  senderId?: string;
  email: string;
  displayName: string;
  used: number;
  currentHourUsage?: number;
  limit: number;
  hourlyLimit?: number;
  minDelayMs: number;
  resetsAt: string;
  minutesUntilReset?: number;
  percentageUsed?: number;
}

export interface SlackStatus {
  localWebhookSetup?: boolean;
  connected: boolean;
  teamName?: string;
  channelName?: string;
  connectedAt?: string;
}

export interface ParsedRecipient {
  email: string;
  variables?: Record<string, string>;
}

export interface SchedulePayload {
  subject: string;
  bodyTemplate: string;
  bodyHtmlTemplate?: string;
  recipients: ParsedRecipient[];
  startTime: string;
  delayBetweenMs: number;
  hourlyLimit: number;
  senderId?: string;
  attachments?: { filename: string; content: string; contentType?: string }[];
}

export interface ScheduleResponse {
  success: boolean;
  campaignId: string;
  totalScheduled: number;
  sendersUsed?: number;
  senderCount?: number;
}
