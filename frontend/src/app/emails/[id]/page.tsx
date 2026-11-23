'use client';

import React from 'react';
import { useParams, useRouter } from 'next/navigation';
import { EmailDetailView } from '../../../components/emails/EmailDetailView';
import { useEmailDetail } from '../../../hooks/useDashboardData';
import { Skeleton } from '../../../components/ui/skeleton';

export default function EmailDetailPage() {
  const params = useParams();
  const router = useRouter();
  const emailId = params.id as string;

  const { data, isLoading, refetch } = useEmailDetail(emailId);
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
        <h2 className="text-base font-semibold text-zinc-900">Email not found</h2>
        <p className="text-xs text-zinc-500 mt-1">
          The requested email could not be retrieved.
        </p>
        <button
          onClick={() => router.push('/dashboard')}
          className="mt-4 text-xs font-semibold text-emerald-600 hover:text-emerald-700"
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
        onBack={() => router.push('/dashboard')}
        onRefresh={() => refetch()}
      />
    </div>
  );
}
