'use client';

import { useQuery } from '@tanstack/react-query';
import { fetchApi } from '../lib/api';
import { SenderQuota } from '../types';

export function useSenders() {
  return useQuery<{ quotas: SenderQuota[] }>({
    queryKey: ['senders', 'quotas'],
    queryFn: () => fetchApi<{ quotas: SenderQuota[] }>('/api/senders/quotas'),
    refetchInterval: 2000, // Live polling Redis quotas every 2 seconds
  });
}

