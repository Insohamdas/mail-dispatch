'use client';

import React from 'react';
import { useParams, useRouter } from 'next/navigation';
import { EmailDetailView } from '../../../components/emails/EmailDetailView';
import { useEmailDetail, useUser } from '../../../hooks/useDashboardData';
import { Skeleton } from '../../../components/ui/skeleton';

export default function EmailDetailPage() {
  const params = useParams();
  const router = useRouter();
  const emailId = params.id as string;

  const { data, isLoading, refetch } = useEmailDetail(emailId);
  const { data: viewer } = useUser();
  const email = data?.email;

  if (isLoading) {
    return (
      <div className="min-h-screen bg-white p-8 max-w-5xl mx-auto space-y-6">
        <Skeleton className="h-8 w-64 rounded-xl" />
        <Skeleton className="h-16 w-full rounded-2xl" />
        <Skeleton className="h-48 w-full rounded-2xl" />
      </div>
    );
  }

  if (!email) {
    return (
      <div className="min-h-screen bg-white p-8 max-w-5xl mx-auto flex flex-col items-center justify-center">
        <h2 className="text-sm font-medium text-zinc-900 tracking-[-0.01em]">Email not found</h2>
        <p className="text-[13px] text-zinc-500 mt-1.5">
          The requested email could not be retrieved.
        </p>
        <button
          onClick={() => router.push('/dashboard')}
          className="mt-4 border-[1.5px] border-[#00a854] text-[#00a854] hover:bg-[#00a854]/5 rounded-full px-5 py-1.5 text-xs font-semibold transition-all"
        >
          Return to Dashboard
        </button>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-white">
      <EmailDetailView
        email={email}
        viewer={viewer}
        onBack={() => router.push('/dashboard')}
        onRefresh={() => refetch()}
      />
    </div>
  );
}
