export type EmailStatus = 'SCHEDULED' | 'RATE_LIMITED' | 'SENDING' | 'SENT' | 'FAILED';

export interface User {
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

export interface EmailDetail extends EmailItem {
  campaignId: string;
  senderId: string;
  campaign?: {
    id: string;
    subject: string;
    bodyTemplate: string;
    delayBetweenMs: number;
    hourlyLimit: number;
    createdAt?: string;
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
  recipients: ParsedRecipient[];
  startTime: string;
  delayBetweenMs: number;
  hourlyLimit: number;
  senderId?: string;
}

export interface ScheduleResponse {
  success: boolean;
  campaignId: string;
  totalScheduled: number;
  sendersUsed?: number;
  senderCount?: number;
}
