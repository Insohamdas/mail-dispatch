import { useQuery } from '@tanstack/react-query';
import { fetchApi, getEngineHealth } from '../../lib/api';

interface Snapshot {
  workerCount: number | null;
  paused: boolean;
  counts: Record<string, number>;
  recovery: { checkedAt: string; recoveredScheduled: number; interruptedMarkedFailed: number } | null;
  checkedAt: string;
}

export function EngineStatus({ live = true, showCounts = true }: { live?: boolean; showCounts?: boolean }) {
  const polling = { refetchInterval: live ? 3000 : false as const, retry: false as const };
  const queue = useQuery({
    queryKey: ['engine-status'],
    queryFn: () => fetchApi<Snapshot>('/api/engine/status', { signal: AbortSignal.timeout(6000) }),
    ...polling,
  });
  const health = useQuery({ queryKey: ['engine-health'], queryFn: getEngineHealth, ...polling });
  const snapshot = queue.isError ? undefined : queue.data;
  const services = health.isError ? undefined : health.data?.services;
  const workers = snapshot?.workerCount;
  let status = 'Checking engine…';
  if (queue.isError || health.isError) status = 'Live diagnostics unavailable';
  else if (services && Object.values(services).includes('unhealthy')) status = 'Service degraded';
  else if (workers === 0) status = 'Worker offline';
  else if (snapshot?.paused) status = 'Queue paused';
  else if (snapshot && workers == null) status = 'Worker status unknown';
  else if (snapshot && services) status = snapshot.counts.active > 0 ? 'Processing jobs' : 'Ready to process';

  const ready = status === 'Processing jobs' || status === 'Ready to process';
  const stateDot = ready ? 'bg-emerald-500' : status === 'Checking engine…' ? 'bg-zinc-400' : 'bg-amber-500';

  return (
    <section aria-label="Engine health" className="overflow-hidden rounded-xl border border-zinc-200 bg-white">
      <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
        <h2 className="flex items-center gap-2.5 text-base font-semibold tracking-tight">
          <span aria-hidden className={`h-2 w-2 rounded-full ${stateDot}`} />{status}
        </h2>
        {snapshot && <time dateTime={snapshot.checkedAt} className="text-xs tabular-nums text-zinc-500">
          Checked {new Date(snapshot.checkedAt).toLocaleTimeString()}
        </time>}
      </div>
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 px-5 pb-4 text-xs text-zinc-600">
        <span>{workers == null ? 'Worker count unknown' : `${workers} connected worker${workers === 1 ? '' : 's'}`}</span>
        {Object.entries({ postgres: 'PostgreSQL', redis: 'Redis', elasticsearch: 'Elasticsearch' }).map(([key, label]) => {
          const value = services?.[key] ?? 'unknown';
          return <span key={key} className="inline-flex items-center gap-1.5" title={`${label}: ${value}`}>
            <span aria-hidden className={`h-1.5 w-1.5 rounded-full ${value === 'healthy' ? 'bg-emerald-500' : value === 'unhealthy' ? 'bg-rose-500' : 'bg-zinc-400'}`} />
            {label}<span className={value === 'healthy' ? 'sr-only' : 'text-zinc-500'}>{value}</span>
          </span>;
        })}
      </div>
      {snapshot && showCounts && <dl aria-label="Queue totals across accounts" className="grid grid-cols-3 gap-y-4 border-t border-zinc-100 bg-zinc-50/50 px-5 py-4 sm:grid-cols-6">
        {['waiting', 'delayed', 'active', 'completed', 'failed', 'paused'].map(state =>
          <div key={state}><dt className="text-xs capitalize text-zinc-500">{state}</dt>
            <dd className="mt-1 text-xl font-medium leading-none tabular-nums">{snapshot.counts[state]}</dd>
          </div>)}
      </dl>}
      {workers === 0 && <p className="px-5 py-2 text-sm">Queued jobs wait until a worker reconnects.</p>}
      {snapshot?.recovery && <details className="border-t border-zinc-100 px-5 py-3 text-xs text-zinc-600">
        <summary className="cursor-pointer font-medium">Last worker recovery check</summary>
        <p className="mt-2">{snapshot.recovery
          ? `${new Date(snapshot.recovery.checkedAt).toLocaleString()} · ${snapshot.recovery.recoveredScheduled} scheduled jobs restored · ${snapshot.recovery.interruptedMarkedFailed} interrupted deliveries marked failed`
          : 'No startup check recorded yet.'}</p>
      </details>}
    </section>
  );
}
