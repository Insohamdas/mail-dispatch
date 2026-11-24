import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  getMe,
  logout,
  getEmails,
  searchEmails,
  getEmailById,
  scheduleEmails,
  retryEmail,
  getSenderQuotas,
  getSenders,
  getSlackStatus,
  disconnectSlack,
} from '../lib/api';
import { SchedulePayload } from '../types';

export function useUser() {
  return useQuery({
    queryKey: ['user'],
    queryFn: async () => {
      try {
        const data = await getMe();
        return data.user;
      } catch {
        return null;
      }
    },
    staleTime: 5000,
    retry: 1,
    refetchOnMount: true,
  });
}

export function useEmails(tab: string = 'all', page: number = 1, limit: number = 20) {
  return useQuery({
    queryKey: ['emails', tab, page, limit],
    queryFn: () => getEmails(tab, page, limit),
    refetchInterval: 5000,
  });
}

export function useEmailSearch(q: string, status?: string, page: number = 1, limit: number = 20) {
  return useQuery({
    queryKey: ['emails-search', q, status, page, limit],
    queryFn: () => searchEmails({ q, status, page, limit }),
    enabled: q.trim().length > 0,
    staleTime: 2000,
  });
}

export function useEmailDetail(id: string | null) {
  return useQuery({
    queryKey: ['email-detail', id],
    queryFn: () => (id ? getEmailById(id) : null),
    enabled: Boolean(id),
  });
}

export function useSenderQuotas() {
  return useQuery({
    queryKey: ['sender-quotas'],
    queryFn: getSenderQuotas,
    refetchInterval: 5000,
  });
}

export function useSenders() {
  return useQuery({
    queryKey: ['senders'],
    queryFn: getSenders,
    staleTime: 30000,
  });
}

export function useSlackStatus() {
  return useQuery({
    queryKey: ['slack-status'],
    queryFn: getSlackStatus,
  });
}

export function useScheduleEmails() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: SchedulePayload) => scheduleEmails(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['emails'] });
      queryClient.invalidateQueries({ queryKey: ['sender-quotas'] });
    },
  });
}

export function useRetryEmail() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (emailId: string) => retryEmail(emailId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['emails'] });
      queryClient.invalidateQueries({ queryKey: ['email-detail'] });
    },
  });
}

export function useDisconnectSlack() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: disconnectSlack,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['slack-status'] });
      queryClient.invalidateQueries({ queryKey: ['user'] });
    },
  });
}

export function useLogout() {
  return useMutation({
    mutationFn: logout,
    onSuccess: () => {
      window.location.href = '/login';
    },
  });
}
