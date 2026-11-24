'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Sidebar } from '../../components/layout/Sidebar';
import { QueueTelemetryView } from '../../components/queue/QueueTelemetryView';
import { useUser, useSlackStatus, useEmails } from '../../hooks/useDashboardData';

export default function QueuePage() {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<'scheduled' | 'sent'>('scheduled');

  const { data: user, isLoading: isUserLoading } = useUser();
  const { data: slackStatus, refetch: refetchSlack } = useSlackStatus();
  const scheduledCountQuery = useEmails('scheduled', 1, 1);
  const sentCountQuery = useEmails('sent', 1, 1);

  return (
    <div className="flex min-h-screen bg-white text-zinc-900 font-sans antialiased">
      <Sidebar
        user={user ?? null}
        isLoadingUser={isUserLoading}
        slackStatus={slackStatus}
        activeTab={activeTab}
        activeView="queue"
        onTabChange={(tab) => {
          router.push(`/dashboard?tab=${tab}`);
        }}
        onViewChange={(view) => {
          if (view === 'list') {
            router.push('/dashboard');
          } else if (view === 'compose') {
            router.push('/dashboard?compose=true');
          }
        }}
        scheduledCount={scheduledCountQuery.data?.pagination?.total ?? 0}
        sentCount={sentCountQuery.data?.pagination?.total ?? 0}
        onRefreshSlack={refetchSlack}
        onComposeClick={() => router.push('/dashboard?compose=true')}
      />

      <main className="flex-1 flex flex-col min-w-0 bg-[#fafafa]">
        <QueueTelemetryView onBack={() => router.push('/dashboard')} />
      </main>
    </div>
  );
}
