'use client';

import { EngineStatus } from './EngineStatus';
import React, { useState } from 'react';
import {
  Activity,
  RotateCw,
  RotateCcw,
  Clock,
  Timer,
  CheckCircle2,
  AlertCircle,
  Play,
  Pause,
  Layers,
  Inbox,
  Copy,
  Check,
  ChevronRight,
  X,
  Server,
  Zap,
  Search,
} from 'lucide-react';
import {
  useQueueStats,
  useQueueJobs,
  useRetryQueueJob,
  useRetryAllQueueJobs,
} from '../../hooks/useQueueData';
import { Card, CardContent } from '../ui/card';
import { Badge } from '../ui/badge';
import { Button } from '../ui/button';
import { Skeleton } from '../ui/skeleton';
import { QueueJobItem } from '../../lib/api';
import { useUser } from '../../hooks/useDashboardData';
import { PersonalEngineView } from './PersonalEngineView';
import { toast } from 'sonner';

const queueMetrics = [
  {
    id: 'active',
    label: 'Active',
    description: 'In SMTP socket',
    icon: Activity,
    labelColor: 'text-blue-700',
    iconStyle: 'bg-blue-50/80 text-blue-600 border-blue-100/90',
    tabColor: 'text-blue-500',
  },
  {
    id: 'delayed',
    label: 'Delayed',
    description: 'Scheduled release',
    icon: Timer,
    labelColor: 'text-amber-700',
    iconStyle: 'bg-amber-50/80 text-amber-600 border-amber-100/90',
    tabColor: 'text-amber-500',
  },
  {
    id: 'waiting',
    label: 'Waiting',
    description: 'Ready in queue',
    icon: Inbox,
    labelColor: 'text-zinc-700',
    iconStyle: 'bg-zinc-100 text-zinc-600 border-zinc-200/90',
    tabColor: 'text-zinc-400',
  },
  {
    id: 'completed',
    label: 'Completed',
    description: 'Delivered to SMTP',
    icon: CheckCircle2,
    labelColor: 'text-emerald-700',
    iconStyle: 'bg-emerald-50/80 text-emerald-600 border-emerald-100/90',
    tabColor: 'text-emerald-500',
  },
  {
    id: 'failed',
    label: 'Failed',
    description: 'Interrupted / Errored',
    icon: AlertCircle,
    labelColor: 'text-rose-700',
    iconStyle: 'bg-rose-50/80 text-rose-600 border-rose-100/90',
    tabColor: 'text-rose-500',
  },
] as const;

const queueTabs = [
  { id: 'all', label: 'All Jobs', icon: Layers, tabColor: 'text-zinc-500' },
  ...queueMetrics,
] as const;

type QueueTab = (typeof queueTabs)[number]['id'];

export const QueueTelemetryView: React.FC = () => {
  const { data: user, isLoading } = useUser();
  if (isLoading) return <p className="p-8">Loading Engine View…</p>;
  if (!user) return <p className="p-8">Sign in to view your jobs.</p>;
  return user.isQueueOperator
    ? <OperatorEngineView />
    : <PersonalEngineView key={user.id} userId={user.id} />;
};

const OperatorEngineView: React.FC = () => {
  const [activeTab, setActiveTab] = useState<QueueTab>('all');
  const [page, setPage] = useState<number>(1);
  const [isLive, setIsLive] = useState<boolean>(true);
  const [selectedJob, setSelectedJob] = useState<QueueJobItem | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [searchFilter, setSearchFilter] = useState<string>('');

  const statsQuery = useQueueStats(isLive ? 3000 : false);
  const jobsQuery = useQueueJobs(activeTab, page, 20, isLive ? 3000 : false);
  const retryMutation = useRetryQueueJob();
  const retryAllMutation = useRetryAllQueueJobs();
  const telemetryError = statsQuery.error ?? jobsQuery.error;

  const counts = statsQuery.data?.counts || {
    active: 0,
    delayed: 0,
    waiting: 0,
    completed: 0,
    failed: 0,
    total: 0,
  };

  const filteredJobs = (jobsQuery.data?.jobs || []).filter((job) => {
    if (!searchFilter.trim()) return true;
    const q = searchFilter.toLowerCase();
    return (
      job.id.toLowerCase().includes(q) ||
      (job.recipient && job.recipient.toLowerCase().includes(q)) ||
      (job.subject && job.subject.toLowerCase().includes(q))
    );
  });

  const selectTab = (tab: QueueTab) => {
    setActiveTab(tab);
    setPage(1);
  };

  const handleCopy = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(text);
    toast.success('Copied to clipboard');
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleRetryJob = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await retryMutation.mutateAsync(id);
      toast.success(`Job ${id} queued for retry`);
    } catch (err: any) {
      toast.error(err.message || 'Failed to retry job');
    }
  };

  const handleRetryAll = async () => {
    try {
      const res = await retryAllMutation.mutateAsync();
      toast.success(`Re-queued ${res.retriedCount} failed jobs`);
    } catch (err: any) {
      toast.error(err.message || 'Failed to retry all jobs');
    }
  };

  const formatDelay = (delayMs: number, timestamp: number) => {
    if (!delayMs || delayMs <= 0) return 'Immediate';
    const target = timestamp + delayMs;
    const diff = target - Date.now();
    if (diff <= 0) return 'Due now';
    const sec = Math.ceil(diff / 1000);
    if (sec < 60) return `in ${sec}s`;
    const min = Math.ceil(sec / 60);
    return `in ${min}m`;
  };

  const formatTime = (ts?: number) => {
    if (!ts) return '-';
    return new Date(ts).toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
  };

  const getStateBadge = (state: string) => {
    switch (state) {
      case 'active':
        return <span className="text-xs font-medium text-blue-600">Active</span>;
      case 'delayed':
        return <span className="text-xs font-medium text-amber-600">Delayed</span>;
      case 'waiting':
        return <span className="text-xs font-medium text-zinc-500">Waiting</span>;
      case 'completed':
        return <span className="text-xs font-medium text-emerald-600">Completed</span>;
      case 'failed':
        return <span className="text-xs font-medium text-rose-600">Failed</span>;
      default:
        return <span className="text-xs font-medium text-zinc-600 capitalize">{state}</span>;
    }
  };

  return (
    <div className="flex-1 flex flex-col h-screen overflow-y-auto bg-[#fafafa]">
      <div className="bg-white border-b border-zinc-200/80 px-8 py-5 sticky top-0 z-30 shadow-2xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <h1 className="text-base font-semibold text-zinc-900">Engine View</h1>
          </div>

          <div className="flex items-center gap-2.5 flex-wrap">
            <button
              onClick={() => setIsLive(!isLive)}
              className={`px-3 py-1.5 rounded-xl text-xs font-medium border flex items-center gap-2 transition-all cursor-pointer shadow-2xs ${isLive
                ? 'bg-white text-zinc-700 border-zinc-200 hover:border-zinc-300 hover:bg-zinc-50/80'
                : 'bg-zinc-50 text-zinc-500 border-zinc-200 hover:bg-zinc-100/80'
                }`}
            >
              {isLive ? (
                <Play className="h-3 w-3 text-emerald-600 fill-emerald-600" />
              ) : (
                <Pause className="h-3 w-3 text-zinc-500 fill-zinc-500" />
              )}
              <span>{isLive ? 'Live Sync' : 'Paused'}</span>
              {isLive && (
                <span className="text-[10px] font-mono px-1.5 py-0.2 rounded-md bg-zinc-100 text-zinc-500 border border-zinc-200/60">
                  3s
                </span>
              )}
            </button>

            <button
              onClick={async () => {
                const results = await Promise.all([statsQuery.refetch(), jobsQuery.refetch()]);
                if (results.every((result) => result.isSuccess)) toast.success('Telemetry refreshed');
              }}
              className="p-2 rounded-xl text-zinc-500 border border-zinc-200 bg-white hover:text-zinc-900 hover:bg-zinc-50 transition-all cursor-pointer shadow-2xs"
              title="Refresh Telemetry"
            >
              <RotateCw className={`h-3.5 w-3.5 ${jobsQuery.isFetching ? 'animate-spin text-zinc-900' : ''}`} strokeWidth={1.75} />
            </button>

            {!telemetryError && counts.failed > 0 && (
              <Button
                variant="outline"
                size="sm"
                onClick={handleRetryAll}
                disabled={retryAllMutation.isPending}
                className="text-xs text-rose-700 border-rose-200 hover:bg-rose-50 shadow-2xs rounded-xl flex items-center gap-1.5"
              >
                <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.75} />
                <span>Retry All Failed ({counts.failed})</span>
              </Button>
            )}
          </div>
        </div>
      </div>

      <div className="px-8 pt-6"><EngineStatus live={isLive} showCounts={false} /></div>
      {telemetryError ? (
        <div role="alert" className="m-8 rounded-xl border bg-white p-5 text-sm">
          <p className="font-semibold">Queue data unavailable</p>
          <p className="mt-1 text-zinc-600">{telemetryError.message}</p>
        </div>
      ) : (
      <div className="p-8 max-w-7xl mx-auto w-full space-y-6">
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5">
          {queueMetrics.map(({ id, label, description, icon: Icon, labelColor, iconStyle }) => (
            <Card
              key={id}
              onClick={() => selectTab(id)}
              className={`cursor-pointer transition-all hover:border-zinc-300 hover:shadow-2xs rounded-2xl group ${activeTab === id
                ? 'border-zinc-900 ring-1 ring-zinc-900 shadow-xs'
                : 'border-zinc-200/80'
              }`}
            >
              <CardContent className="p-4">
                <div className="flex items-center justify-between mb-3">
                  <span className={`text-xs font-semibold tracking-[-0.01em] ${labelColor}`}>{label}</span>
                  <div className={`h-8 w-8 rounded-xl border flex items-center justify-center transition-transform group-hover:scale-105 shadow-2xs ${iconStyle}`}>
                    <Icon className="h-4 w-4" strokeWidth={1.75} />
                  </div>
                </div>
                <div className="text-3xl font-semibold tracking-tight text-[#0d0d0d] tabular-nums">
                  {statsQuery.isLoading ? <Skeleton className="h-7 w-12" /> : counts[id]}
                </div>
                <p className="text-[11px] text-zinc-400 mt-1 truncate">{description}</p>
              </CardContent>
            </Card>
          ))}
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2">
          <div className="bg-zinc-200/60 p-1 rounded-xl flex items-center gap-1 text-xs font-medium select-none overflow-x-auto">
            {queueTabs.map(({ id, label, icon: TabIcon, tabColor }) => (
              <button
                key={id}
                onClick={() => selectTab(id)}
                className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer flex items-center gap-1.5 ${activeTab === id
                  ? 'bg-white text-zinc-900 shadow-2xs font-semibold'
                  : 'text-zinc-600 hover:text-zinc-900'
                }`}
              >
                <TabIcon className={`h-3 w-3 ${tabColor}`} strokeWidth={1.75} />
                <span>{label}</span>
                <span
                  className={`text-[11px] px-1.5 py-0.2 rounded-md font-medium tabular-nums ${activeTab === id
                    ? 'bg-zinc-100 text-zinc-700 border border-zinc-200/60'
                    : 'bg-zinc-300/60 text-zinc-600'
                  }`}
                >
                  {id === 'all' ? counts.total : counts[id]}
                </span>
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-72">
            <Search className="h-3.5 w-3.5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" strokeWidth={1.75} />
            <input
              type="text"
              value={searchFilter}
              onChange={(e) => setSearchFilter(e.target.value)}
              placeholder="Search recipient or subject..."
              className="w-full bg-white border border-zinc-200/90 rounded-xl pl-9 pr-4 py-1.5 text-xs text-zinc-800 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all shadow-2xs"
            />
          </div>
        </div>

        <Card className="overflow-hidden border border-zinc-200/80 shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#fafafa] border-b border-zinc-200/80 text-zinc-500 font-medium select-none">
                <tr>
                  <th className="py-3 px-4 font-medium">Job ID</th>
                  <th className="py-3 px-4 font-medium">State</th>
                  <th className="py-3 px-4 font-medium">Recipient & Subject</th>
                  <th className="py-3 px-4 font-medium">Timing</th>
                  <th className="py-3 px-4 font-medium">Attempts</th>
                  <th className="py-3 px-4 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100 text-zinc-700">
                {jobsQuery.isLoading ? (
                  Array.from({ length: 5 }).map((_, i) => (
                    <tr key={i} className="animate-pulse">
                      <td className="py-4 px-4"><Skeleton className="h-4 w-28" /></td>
                      <td className="py-4 px-4"><Skeleton className="h-5 w-16 rounded-full" /></td>
                      <td className="py-4 px-4"><Skeleton className="h-4 w-44" /></td>
                      <td className="py-4 px-4"><Skeleton className="h-4 w-24" /></td>
                      <td className="py-4 px-4"><Skeleton className="h-4 w-12" /></td>
                      <td className="py-4 px-4 text-right"><Skeleton className="h-6 w-16 ml-auto" /></td>
                    </tr>
                  ))
                ) : filteredJobs.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-14 text-center text-zinc-400">
                      <div className="flex flex-col items-center justify-center gap-3">
                        <div className="h-12 w-12 rounded-2xl bg-zinc-100 border border-zinc-200/80 flex items-center justify-center text-zinc-400 shadow-2xs">
                          <Inbox className="h-6 w-6" strokeWidth={1.75} />
                        </div>
                        <div className="text-center">
                          <p className="text-sm font-semibold text-zinc-800">
                            {searchFilter ? 'No matching jobs found' : `No jobs in ${activeTab} queue`}
                          </p>
                          <p className="text-xs text-zinc-400 mt-0.5">
                            {searchFilter ? 'Try clearing your search query.' : 'Schedule a campaign from the Compose window to dispatch emails.'}
                          </p>
                        </div>
                      </div>
                    </td>
                  </tr>
                ) : (
                  filteredJobs.map((job) => (
                    <tr
                      key={job.id}
                      onClick={() => setSelectedJob(job)}
                      className="hover:bg-zinc-50/80 transition-colors cursor-pointer group"
                    >
                      <td className="py-3 px-4 font-mono text-xs text-zinc-800">
                        <div className="flex items-center gap-1.5">
                          <span className="font-medium text-xs">{job.id}</span>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleCopy(job.id);
                            }}
                            className="opacity-0 group-hover:opacity-100 text-zinc-400 hover:text-zinc-700 hover:bg-zinc-100/90 rounded p-1 transition-all cursor-pointer"
                            title="Copy Job ID"
                          >
                            {copiedId === job.id ? (
                              <Check className="h-3 w-3 text-emerald-600" strokeWidth={1.75} />
                            ) : (
                              <Copy className="h-3 w-3" strokeWidth={1.75} />
                            )}
                          </button>
                        </div>
                      </td>

                      <td className="py-3 px-4">
                        {getStateBadge(job.state)}
                      </td>

                      <td className="py-3 px-4 max-w-xs">
                        <p className="font-medium text-[13px] text-[#0d0d0d] truncate">
                          {job.recipient}
                        </p>
                        <p className="text-xs text-zinc-500 truncate mt-0.5 leading-relaxed">
                          {job.subject}
                        </p>
                      </td>

                      <td className="py-3 px-4 text-zinc-600 text-xs">
                        {job.state === 'delayed' ? (
                          <span className="text-amber-700 font-medium">
                            {formatDelay(job.delay, job.timestamp)}
                          </span>
                        ) : job.finishedOn ? (
                          <span>Finished {formatTime(job.finishedOn)}</span>
                        ) : job.processedOn ? (
                          <span className="text-blue-600">Started {formatTime(job.processedOn)}</span>
                        ) : (
                          <span>Queued {formatTime(job.timestamp)}</span>
                        )}
                      </td>

                      <td className="py-3 px-4 tabular-nums text-xs font-medium">
                        <span className={job.attemptsMade > 1 ? 'text-amber-600 font-semibold' : 'text-zinc-600'}>
                          {job.attemptsMade}
                        </span>
                        <span className="text-zinc-400 font-normal"> / 3</span>
                      </td>

                      <td className="py-3 px-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          {job.state === 'failed' && (
                            <button
                              type="button"
                              onClick={(e) => handleRetryJob(job.id, e)}
                              disabled={retryMutation.isPending}
                              className="px-2.5 py-1 text-[11px] font-semibold text-rose-700 hover:bg-rose-100/70 border border-rose-200 rounded-lg transition-colors shadow-2xs"
                            >
                              Retry
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedJob(job);
                            }}
                            className="inline-flex items-center justify-center h-7 w-7 rounded-lg border border-transparent hover:border-zinc-200 hover:bg-zinc-100/80 text-zinc-400 hover:text-zinc-700 transition-all shadow-2xs"
                            title="Inspect Job"
                          >
                            <ChevronRight className="h-3.5 w-3.5" strokeWidth={1.75} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {jobsQuery.data?.pagination && jobsQuery.data.pagination.totalPages > 1 && (
            <div className="px-5 py-3 border-t border-zinc-100 flex items-center justify-between text-xs bg-white">
              <span className="text-zinc-500 font-mono text-[11px]">
                Total {jobsQuery.data.pagination.total} jobs
              </span>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={page <= 1}
                  className="h-7 text-xs shadow-2xs"
                >
                  Previous
                </Button>
                <span className="text-zinc-600 font-mono text-xs px-2">
                  {page} / {jobsQuery.data.pagination.totalPages}
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setPage((p) => p + 1)}
                  disabled={page >= jobsQuery.data.pagination.totalPages}
                  className="h-7 text-xs shadow-2xs"
                >
                  Next
                </Button>
              </div>
            </div>
          )}
        </Card>
      </div>

      )}
      {!telemetryError && selectedJob && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs animate-in fade-in duration-150">
          <div
            className="bg-white rounded-2xl border border-zinc-200 shadow-2xl max-w-lg w-full p-6 space-y-4 max-h-[85vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-zinc-100">
              <div>
                <h3 className="font-semibold text-sm text-[#0d0d0d] tracking-tight">Job Inspector</h3>
                <p className="text-[11px] text-zinc-400">BullMQ live memory payload snapshot</p>
              </div>
              <button
                onClick={() => setSelectedJob(null)}
                className="p-1.5 rounded-lg hover:bg-zinc-100 text-zinc-400 hover:text-zinc-700 transition-colors cursor-pointer"
                title="Close"
              >
                <X className="h-4 w-4" strokeWidth={1.75} />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <span className="text-zinc-400 block text-[11px] mb-0.5">Job ID</span>
                <p className="font-mono bg-zinc-50 p-2 rounded-lg border border-zinc-200/60 text-zinc-800 break-all select-all">
                  {selectedJob.id}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <span className="text-zinc-400 block text-[11px]">State</span>
                  <div className="mt-1">{getStateBadge(selectedJob.state)}</div>
                </div>
                <div>
                  <span className="text-zinc-400 block text-[11px]">Attempts Made</span>
                  <p className="font-semibold text-zinc-800 mt-1">{selectedJob.attemptsMade} of 3</p>
                </div>
              </div>

              <div>
                <span className="text-zinc-400 block text-[11px] mb-0.5">Lead Recipient</span>
                <p className="font-medium text-zinc-900 bg-zinc-50 p-2 rounded-lg border border-zinc-200/60">
                  {selectedJob.recipient}
                </p>
              </div>

              <div>
                <span className="text-zinc-400 block text-[11px] mb-0.5">Subject Template</span>
                <p className="text-zinc-700 bg-zinc-50 p-2 rounded-lg border border-zinc-200/60">
                  {selectedJob.subject}
                </p>
              </div>

              {selectedJob.failedReason && (
                <div>
                  <span className="text-rose-600 font-semibold block text-[11px] mb-0.5">
                    Failure Reason
                  </span>
                  <p className="bg-rose-50 text-rose-800 p-2 rounded-lg border border-rose-200/80 font-mono text-[11px] break-all">
                    {selectedJob.failedReason}
                  </p>
                </div>
              )}

              <div className="bg-zinc-50 p-3 rounded-xl border border-zinc-200/60 space-y-1 font-mono text-[11px] text-zinc-600">
                <p>Created: {new Date(selectedJob.timestamp).toLocaleString()}</p>
                {selectedJob.processedOn && (
                  <p>Processed: {new Date(selectedJob.processedOn).toLocaleString()}</p>
                )}
                {selectedJob.finishedOn && (
                  <p>Finished: {new Date(selectedJob.finishedOn).toLocaleString()}</p>
                )}
                {selectedJob.delay > 0 && (
                  <p className="text-amber-700 font-semibold">
                    Scheduled Delay: {selectedJob.delay}ms ({formatDelay(selectedJob.delay, selectedJob.timestamp)})
                  </p>
                )}
              </div>
            </div>

            <div className="pt-2 flex items-center justify-end gap-2">
              {selectedJob.state === 'failed' && (
                <Button
                  size="sm"
                  onClick={async () => {
                    await retryMutation.mutateAsync(selectedJob.id);
                    toast.success('Job re-queued');
                    setSelectedJob(null);
                  }}
                  className="bg-rose-600 hover:bg-rose-700 text-white text-xs"
                >
                  Retry Job
                </Button>
              )}
              <Button
                variant="outline"
                size="sm"
                onClick={() => setSelectedJob(null)}
                className="text-xs"
              >
                Close
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
