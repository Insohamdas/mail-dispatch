import {
  User,
  EmailDetail,
  EmailStatus,
  EmailUpdate,
  PaginatedEmailsResponse,
  SearchEmailsResponse,
  SenderQuota,
  Sender,
  SlackStatus,
  SchedulePayload,
  ScheduleResponse,
} from '../types';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';

async function requestApi(endpoint: string, options: RequestInit = {}): Promise<Response> {
  const url = `${API_URL}${endpoint.startsWith('/') ? endpoint : `/${endpoint}`}`;

  const headers = new Headers(options.headers);
  if (options.body && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json');

  const res = await fetch(url, {
    ...options,
    credentials: 'include',
    headers,
  });

  if (res.status === 401) {
    if (typeof window !== 'undefined' && !window.location.pathname.startsWith('/login')) {
      window.location.href = '/login';
    }
    throw new Error('Unauthorized');
  }

  if (!res.ok) {
    let errorData: any = {};
    try {
      errorData = await res.json();
    } catch {
      errorData = { error: res.statusText };
    }
    throw new Error(errorData.error || errorData.message || 'API request failed');
  }

  return res;
}

export async function fetchApi<T>(endpoint: string, options?: RequestInit): Promise<T> {
  const response = await requestApi(endpoint, options);
  return response.json();
}

export async function getMe(): Promise<{ user: User }> {
  return fetchApi<{ user: User }>('/api/auth/me');
}

export async function logout(): Promise<{ ok: boolean }> {
  return fetchApi<{ ok: boolean }>('/api/auth/logout', { method: 'POST' });
}

export async function getEmails(
  tab: string = 'all',
  page: number = 1,
  limit: number = 20
): Promise<PaginatedEmailsResponse> {
  return fetchApi<PaginatedEmailsResponse>(`/api/emails?tab=${tab}&page=${page}&limit=${limit}`);
}

export async function searchEmails(params: {
  q: string;
  status?: string;
  page?: number;
  limit?: number;
}): Promise<SearchEmailsResponse> {
  const qp = new URLSearchParams();
  if (params.q) qp.set('q', params.q);
  if (params.status && params.status !== 'all') qp.set('status', params.status);
  if (params.page) qp.set('page', String(params.page));
  if (params.limit) qp.set('limit', String(params.limit));

  return fetchApi<SearchEmailsResponse>(`/api/emails/search?${qp.toString()}`);
}

export async function getEmailById(id: string): Promise<{ email: EmailDetail }> {
  return fetchApi<{ email: EmailDetail }>(`/api/emails/${id}`);
}

export async function updateEmail(id: string, changes: EmailUpdate): Promise<{ success?: boolean; starred?: boolean }> {
  return fetchApi(`/api/emails/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify(changes),
  });
}

export async function deleteEmail(id: string, status: EmailStatus): Promise<{ success: boolean }> {
  return fetchApi(`/api/emails/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    body: JSON.stringify({ status }),
  });
}

export async function getEmailAttachment(emailId: string, attachmentId: string): Promise<Blob> {
  const response = await requestApi(`/api/emails/${encodeURIComponent(emailId)}/attachments/${encodeURIComponent(attachmentId)}`, {
    headers: { Accept: 'application/octet-stream' },
  });
  if (response.headers.get('content-type')?.split(';')[0] !== 'application/octet-stream') {
    throw new Error('Could not read the attachment file');
  }
  return response.blob();
}

export async function scheduleEmails(payload: SchedulePayload): Promise<ScheduleResponse> {
  const idempotencyKey =
    typeof crypto !== 'undefined' && crypto.randomUUID
      ? crypto.randomUUID()
      : `idem_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;

  return fetchApi<ScheduleResponse>('/api/emails/schedule', {
    method: 'POST',
    headers: {
      'Idempotency-Key': idempotencyKey,
    },
    body: JSON.stringify(payload),
  });
}

export async function retryEmail(id: string): Promise<{ success: boolean; message: string }> {
  return fetchApi<{ success: boolean; message: string }>(`/api/emails/${id}/retry`, {
    method: 'POST',
  });
}

export async function getSenderQuotas(): Promise<{ quotas: SenderQuota[] }> {
  return fetchApi<{ quotas: SenderQuota[] }>('/api/senders/quotas');
}

export async function getSenders(): Promise<{ senders: Sender[] }> {
  return fetchApi<{ senders: Sender[] }>('/api/senders');
}

export async function getSlackStatus(): Promise<SlackStatus> {
  return fetchApi<SlackStatus>('/api/slack/status');
}

export async function disconnectSlack(): Promise<{ ok: boolean; connected: boolean }> {
  return fetchApi<{ ok: boolean; connected: boolean }>('/api/slack/disconnect', {
    method: 'DELETE',
  });
}


export interface QueueStats {
  queueName: string;
  concurrency: number;
  isPaused: boolean;
  counts: {
    active: number;
    delayed: number;
    waiting: number;
    completed: number;
    failed: number;
    paused: number;
    total: number;
  };
  timestamp: string;
}

export interface QueueJobItem {
  id: string;
  name: string;
  emailId: string;
  recipient: string;
  subject: string;
  senderEmail: string;
  dbStatus: string;
  state: 'active' | 'delayed' | 'waiting' | 'completed' | 'failed';
  delay: number;
  timestamp: number;
  processedOn?: number;
  finishedOn?: number;
  attemptsMade: number;
  failedReason?: string;
  stacktrace?: string[];
}

export interface QueueJobsResponse {
  jobs: QueueJobItem[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export async function getQueueStats(): Promise<QueueStats> {
  return fetchApi<QueueStats>('/api/queue/stats');
}

export async function getQueueJobs(
  status: string = 'all',
  page: number = 1,
  limit: number = 25
): Promise<QueueJobsResponse> {
  return fetchApi<QueueJobsResponse>(
    `/api/queue/jobs?status=${status}&page=${page}&limit=${limit}`
  );
}

export async function retryQueueJob(id: string): Promise<{ success: boolean; message: string }> {
  return fetchApi<{ success: boolean; message: string }>(`/api/queue/retry/${id}`, {
    method: 'POST',
  });
}

export async function retryAllQueueJobs(): Promise<{ success: boolean; retriedCount: number }> {
  return fetchApi<{ success: boolean; retriedCount: number }>('/api/queue/retry-all', {
    method: 'POST',
  });
}

export async function getEngineHealth() {
  const response = await fetch(`${API_URL}/health`, { cache: 'no-store', signal: AbortSignal.timeout(6000) });
  if (!response.ok && response.status !== 503) throw new Error('Health check unavailable');
  return await response.json() as { services: Record<string, string> };
}
