'use client';

import { useQuery } from '@tanstack/react-query';
import { fetchApi } from '../lib/api';
import { Email } from '../types';

interface EmailsResponse {
  emails: Email[];
  pagination: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

export function useEmails(status: string = 'scheduled', page: number = 1) {
  return useQuery<EmailsResponse>({
    queryKey: ['emails', status, page],
    queryFn: () => fetchApi<EmailsResponse>(`/api/emails?status=${status}&page=${page}&limit=15`),
    refetchInterval: 3000, // Live poll every 3 seconds for schedule progress
  });
}

