'use client';

import { useQuery } from '@tanstack/react-query';
import { fetchApi } from '../lib/api';
import { User } from '../types';

export function useAuth() {
  const { data, isLoading, isError, refetch } = useQuery<{ user: User | null }>({
    queryKey: ['auth', 'me'],
    queryFn: () => fetchApi<{ user: User | null }>('/api/auth/me'),
    retry: false,
    staleTime: 5 * 60 * 1000,
  });

  return {
    user: data?.user || null,
    isAuthenticated: !!data?.user,
    isLoading,
    isError,
    refetch,
  };
}

