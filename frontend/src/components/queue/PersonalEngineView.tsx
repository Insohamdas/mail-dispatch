import Link from 'next/link';
import { useState } from 'react';
import { EngineStatus } from './EngineStatus';
import { useQuery } from '@tanstack/react-query';
import { fetchApi } from '../../lib/api';
import { Button } from '../ui/button';

interface EngineJob {
  id: string;
  recipient: string;
  subject: string;
  scheduledAt: string;
  sentAt: string | null;
  status: string;
  queueState: string;
  errorMessage: string | null;
}

export function PersonalEngineView({ userId }: { userId: string }) {
  const [page, setPage] = useState(1);
  const query = useQuery({
    queryKey: ['personal-engine', userId, page],
    queryFn: () => fetchApi<{ jobs: EngineJob[]; counts: Record<string, number>; totalPages: number }>(`/api/emails/engine?page=${page}`),
    refetchInterval: 3000,
  });

  return (
    <section className="p-6 space-y-5">
      <header className="flex items-center gap-4">
        <h1 className="font-semibold">Engine View</h1>
      </header>
      <EngineStatus showCounts={false} />
      {query.isSuccess && <dl aria-label="Your email totals" className="grid grid-cols-2 gap-4 rounded-xl border bg-white p-5 sm:grid-cols-5">
        {Object.entries({ SCHEDULED: 'Scheduled', RATE_LIMITED: 'Rate limited', SENDING: 'Sending', SENT: 'Sent', FAILED: 'Failed' }).map(([status, label]) => (
          <div key={status}>
            <dt className="text-sm text-zinc-500">{label}</dt>
            <dd className="mt-1 text-xl font-medium tabular-nums">{query.data.counts ? (query.data.counts[status] ?? 0) : '—'}</dd>
          </div>
        ))}
      </dl>}
      <h2 className="text-sm font-medium">Your email jobs</h2>
      {query.isError ? <p role="alert">{query.error.message}</p>
        : query.isPending ? <p>Loading jobs…</p>
        : !query.data.jobs.length ? <p>No jobs on this page.</p>
        : <div className="overflow-x-auto rounded-xl border bg-white">
          <table className="w-full text-left text-sm">
            <thead className="bg-zinc-50"><tr>
              {['Recipient', 'Subject', 'Scheduled for', 'Delivery status', 'Queue state'].map(label =>
                <th key={label} className="p-3 font-medium">{label}</th>)}
            </tr></thead>
            <tbody>{query.data.jobs.map(job => <tr key={job.id} className="border-t">
              <td className="p-3">{job.recipient}</td>
              <td className="p-3"><Link className="font-medium underline decoration-zinc-300 underline-offset-4 hover:decoration-zinc-700" href={`/emails/${job.id}`}>{job.subject}</Link></td>
              <td className="p-3">{new Date(job.scheduledAt).toLocaleString()}</td>
              <td className="p-3 capitalize">{job.status.toLowerCase().replace(/_/g, ' ')}
                {job.sentAt && <time className="block text-xs normal-case text-zinc-500" dateTime={job.sentAt}>{new Date(job.sentAt).toLocaleString()}</time>}
                {job.errorMessage && <p className="mt-1 text-xs normal-case text-rose-700">{job.errorMessage}</p>}
              </td>
              <td className="p-3 capitalize">{job.queueState === 'unknown' ? 'No queue record' : job.queueState}</td>
            </tr>)}</tbody>
          </table>
        </div>}
      {(page > 1 || (query.data?.totalPages ?? 0) > 1) && <div className="flex items-center gap-3">
        <Button variant="outline" disabled={page === 1} onClick={() => setPage(page - 1)}>Previous</Button>
        <span>Page {page}</span>
        <Button variant="outline" disabled={page >= (query.data?.totalPages ?? 0)} onClick={() => setPage(page + 1)}>Next</Button>
      </div>}
    </section>
  );
}
