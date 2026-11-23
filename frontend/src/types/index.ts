export type EmailStatus = 'SCHEDULED' | 'RATE_LIMITED' | 'SENDING' | 'SENT' | 'FAILED';

export interface User {
  id: string;
  email: string;
  name: string;
  avatarUrl?: string | null;
  slackIntegration?: SlackIntegration | null;
}

export interface SlackIntegration {
  id: string;
  teamId: string;
  teamName: string;
  channelName: string;
  connectedAt: string;
}

export interface Sender {
  id: string;
  email: string;
  displayName: string;
  smtpHost: string;
  smtpPort: number;
  hourlyLimit: number;
  minDelayMs: number;
  isActive: boolean;
}

export interface Campaign {
  id: string;
  subject: string;
  bodyTemplate: string;
  startTime: string;
  delayBetweenMs: number;
  hourlyLimit: number;
  totalLeads: number;
  createdAt: string;
}

export interface Email {
  id: string;
  campaignId: string;
  senderId: string;
  sender?: Sender;
  recipient: string;
  subject: string;
  body: string;
  status: EmailStatus;
  scheduledAt: string;
  sentAt?: string | null;
  messageId?: string | null;
  previewUrl?: string | null;
  errorMessage?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface SenderQuota {
  senderId: string;
  displayName: string;
  email: string;
  hourlyLimit: number;
  currentHourUsage: number;
  percentageUsed: number;
  minDelayMs: number;
}

export interface SearchResult {
  hits: Email[];
  total: number;
  tookMs: number;
}

