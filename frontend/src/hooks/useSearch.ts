'use client';

import { useQuery } from '@tanstack/react-query';
import { fetchApi } from '../lib/api';
import { SearchResult } from '../types';

export function useSearch(query: string) {
  return useQuery<SearchResult>({
    queryKey: ['search', query],
    queryFn: () => fetchApi<SearchResult>(`/api/emails/search?q=${encodeURIComponent(query)}`),
    enabled: query.trim().length > 1,
    staleTime: 1000,
  });
}

