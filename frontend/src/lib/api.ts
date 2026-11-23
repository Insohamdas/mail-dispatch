import {
  User,
  EmailDetail,
  PaginatedEmailsResponse,
  SearchEmailsResponse,
  SenderQuota,
  Sender,
  SlackStatus,
  SchedulePayload,
  ScheduleResponse,
} from '../types';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';

export async function fetchApi<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const url = `${API_URL}${endpoint.startsWith('/') ? endpoint : `/${endpoint}`}`;

  const res = await fetch(url, {
    ...options,
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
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

  return res.json();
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
