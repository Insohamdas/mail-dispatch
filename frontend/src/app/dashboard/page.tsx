'use client';

import React, { useState, useEffect, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { Sidebar } from '../../components/layout/Sidebar';
import { TopSearchBar } from '../../components/layout/TopSearchBar';
import { EmailList } from '../../components/emails/EmailList';
import { EmailDetailView } from '../../components/emails/EmailDetailView';
import { ComposeView } from '../../components/compose/ComposeView';
import {
  useUser,
  useEmails,
  useEmailSearch,
  useEmailDetail,
  useSlackStatus,
} from '../../hooks/useDashboardData';
import { EmailItem } from '../../types';
import { toast } from 'sonner';

interface UrlSyncProps {
  onTabChange: (tab: 'scheduled' | 'sent') => void;
  onViewChange: (view: 'list' | 'compose' | 'detail') => void;
}

function DashboardUrlSync({ onTabChange, onViewChange }: UrlSyncProps) {
  const searchParams = useSearchParams();

  useEffect(() => {
    const slackParam = searchParams.get('slack');
    if (slackParam === 'connected') {
      toast.success('Slack workspace connected successfully! Rate-limit alerts active.');
    } else if (slackParam === 'error') {
      toast.error('Slack OAuth connection was cancelled or encountered an error.');
    }

    const tabParam = searchParams.get('tab');
    if (tabParam === 'sent' || tabParam === 'scheduled') {
      onTabChange(tabParam);
    }

    const composeParam = searchParams.get('compose');
    if (composeParam === 'true') {
      onViewChange('compose');
    }
  }, [searchParams, onTabChange, onViewChange]);

  return null;
}

export default function DashboardPage() {
  const [activeTab, setActiveTab] = useState<'scheduled' | 'sent'>('scheduled');
  const [view, setView] = useState<'list' | 'compose' | 'detail'>('list');
  const [selectedEmailId, setSelectedEmailId] = useState<string | null>(null);

  const [page, setPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState('ALL');

  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQuery(searchQuery.trim());
      setPage(1);
    }, 250);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  const { data: user } = useUser();
  const { data: slackStatus, refetch: refetchSlack } = useSlackStatus();

  const emailsQuery = useEmails(
    statusFilter !== 'ALL' ? statusFilter : activeTab,
    page,
    20
  );

  const scheduledCountQuery = useEmails('scheduled', 1, 1);
  const sentCountQuery = useEmails('sent', 1, 1);

  const searchQueryResult = useEmailSearch(
    debouncedQuery,
    statusFilter !== 'ALL' ? statusFilter : undefined,
    page,
    20
  );

  const emailDetailQuery = useEmailDetail(selectedEmailId);

  const isSearchActive = debouncedQuery.length > 0;
  const activeDataset = isSearchActive ? searchQueryResult.data : emailsQuery.data;
  const isLoading = isSearchActive ? searchQueryResult.isLoading : emailsQuery.isLoading;

  const searchHits = searchQueryResult.data?.items || searchQueryResult.data?.hits || [];

  const emails: EmailItem[] = isSearchActive
    ? searchHits.map((hit: any) => ({
        id: hit.id,
        recipient: hit.recipient,
        senderId: hit.senderEmail || hit.senderId || '',
        campaignId: hit.campaignId || '',
        subject: hit.subject,
        body: hit.body || '',
        bodySnippet: hit.body || '',
        status: hit.status,
        scheduledAt: hit.scheduledAt,
        sentAt: hit.sentAt,
        previewUrl: hit.previewUrl,
        sender: hit.sender || {
          id: hit.senderEmail || 'sender',
          email: hit.senderEmail || 'sender@example.com',
          displayName: (hit.senderEmail || 'sender').split('@')[0],
          hourlyLimit: 50,
          minDelayMs: 2000,
        },
      }))
    : emailsQuery.data?.emails || [];

  const pagination =
    activeDataset && 'pagination' in activeDataset
      ? activeDataset.pagination
      : {
          page: 1,
          limit: 20,
          total: emails.length,
          totalPages: 1,
        };

  const handleSelectEmail = (item: EmailItem) => {
    setSelectedEmailId(item.id);
    setView('detail');
  };

  const handleRefresh = () => {
    if (isSearchActive) {
      searchQueryResult.refetch();
    } else {
      emailsQuery.refetch();
    }
    scheduledCountQuery.refetch();
    sentCountQuery.refetch();
    toast.info('Refreshed email dispatches');
  };

  if (view === 'compose') {
    return (
      <div className="min-h-screen bg-white">
        <Suspense fallback={null}>
          <DashboardUrlSync onTabChange={setActiveTab} onViewChange={setView} />
        </Suspense>
        <ComposeView
          onBack={() => setView('list')}
          onScheduledSuccess={() => {
            setView('list');
            handleRefresh();
          }}
        />
      </div>
    );
  }

  if (view === 'detail' && selectedEmailId) {
    if (emailDetailQuery.isLoading) {
      return (
        <div className="min-h-screen bg-white p-8 max-w-5xl mx-auto flex items-center justify-center">
          <p className="text-xs text-zinc-400">Loading email details...</p>
        </div>
      );
    }

    if (emailDetailQuery.data?.email) {
      return (
        <div className="min-h-screen bg-white">
          <Suspense fallback={null}>
            <DashboardUrlSync onTabChange={setActiveTab} onViewChange={setView} />
          </Suspense>
          <EmailDetailView
            email={emailDetailQuery.data.email}
            onBack={() => {
              setView('list');
              setSelectedEmailId(null);
            }}
            onRefresh={() => {
              emailDetailQuery.refetch();
              handleRefresh();
            }}
          />
        </div>
      );
    }
  }

  return (
    <div className="flex min-h-screen bg-white text-zinc-900 font-sans antialiased">
      <Suspense fallback={null}>
        <DashboardUrlSync onTabChange={setActiveTab} onViewChange={setView} />
      </Suspense>

      <Sidebar
        user={user ?? null}
        slackStatus={slackStatus}
        activeTab={activeTab}
        onTabChange={(tab) => {
          setActiveTab(tab);
          setSearchQuery('');
          setStatusFilter('ALL');
          setPage(1);
        }}
        scheduledCount={scheduledCountQuery.data?.pagination?.total ?? 0}
        sentCount={sentCountQuery.data?.pagination?.total ?? 0}
        onRefreshSlack={refetchSlack}
        onComposeClick={() => setView('compose')}
      />

      <main className="flex-1 flex flex-col min-w-0 bg-white">
        <header className="h-16 border-b border-zinc-100 px-6 sm:px-8 flex items-center justify-between bg-white sticky top-0 z-30">
          <TopSearchBar
            value={searchQuery}
            onChange={setSearchQuery}
            statusFilter={statusFilter}
            onStatusFilterChange={(val) => {
              setStatusFilter(val);
              setPage(1);
            }}
            onRefresh={handleRefresh}
            tookMs={isSearchActive ? searchQueryResult.data?.tookMs : undefined}
            totalResults={isSearchActive ? searchQueryResult.data?.total : undefined}
            isSearching={isSearchActive && searchQueryResult.isLoading}
          />
        </header>

        <div className="flex-1 overflow-y-auto">
          <EmailList
            emails={emails}
            isLoading={isLoading}
            onSelect={handleSelectEmail}
            onRefresh={handleRefresh}
            page={page}
            totalPages={pagination.totalPages || 1}
            totalItems={pagination.total || 0}
            onPageChange={setPage}
            emptyTitle={
              isSearchActive
                ? `No emails found for "${debouncedQuery}"`
                : activeTab === 'scheduled'
                ? 'No scheduled dispatches'
                : 'No sent emails yet'
            }
            emptyDescription={
              isSearchActive
                ? 'Try searching with a different recipient, subject, or keyword.'
                : activeTab === 'scheduled'
                ? 'Click the Compose button above to schedule your next email campaign.'
                : 'Emails will appear here once processed and dispatched by the queue workers.'
            }
          />
        </div>
      </main>
    </div>
  );
}
