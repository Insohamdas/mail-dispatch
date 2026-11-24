import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { getQueueStats, getQueueJobs, retryQueueJob, retryAllQueueJobs } from '../lib/api';

export function useQueueStats(refetchInterval: number | false = 3000) {
  return useQuery({
    queryKey: ['queue-stats'],
    queryFn: getQueueStats,
    refetchInterval,
  });
}

export function useQueueJobs(
  status: string = 'all',
  page: number = 1,
  limit: number = 25,
  refetchInterval: number | false = 3000
) {
  return useQuery({
    queryKey: ['queue-jobs', status, page, limit],
    queryFn: () => getQueueJobs(status, page, limit),
    refetchInterval,
  });
}

export function useRetryQueueJob() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => retryQueueJob(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['queue-stats'] });
      qc.invalidateQueries({ queryKey: ['queue-jobs'] });
    },
  });
}

export function useRetryAllQueueJobs() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: retryAllQueueJobs,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['queue-stats'] });
      qc.invalidateQueries({ queryKey: ['queue-jobs'] });
    },
  });
}
