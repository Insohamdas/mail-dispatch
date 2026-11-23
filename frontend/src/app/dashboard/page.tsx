'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Sidebar } from '../../components/layout/Sidebar';
import { TopSearchBar } from '../../components/layout/TopSearchBar';
import { UserMenu } from '../../components/layout/UserMenu';
import { SlackConnectBtn } from '../../components/layout/SlackConnectBtn';
import { SenderQuotaBars } from '../../components/widgets/SenderQuotaBars';
import { EmailList } from '../../components/emails/EmailList';
import { useAuth } from '../../hooks/useAuth';
import { useEmails } from '../../hooks/useEmails';
import { Plus, Clock, Send, AlertCircle } from 'lucide-react';

export default function DashboardPage() {
  const { user, refetch: refetchUser } = useAuth();
  const [activeTab, setActiveTab] = useState<'scheduled' | 'sent'>('scheduled');
  const [page, setPage] = useState(1);

  const { data, isLoading, refetch } = useEmails(activeTab, page);

  const emails = data?.emails || [];
  const pagination = data?.pagination;

  return (
    <div className="flex min-h-screen bg-[#090d16] text-gray-100">
      <Sidebar />

      <main className="flex-1 flex flex-col min-w-0">
        {/* Top Header */}
        <header className="h-16 border-b border-gray-800/80 px-6 flex items-center justify-between bg-[#0b101c]/80 backdrop-blur-md sticky top-0 z-40">
          <TopSearchBar />
          <div className="flex items-center space-x-4">
            <SlackConnectBtn integration={user?.slackIntegration} onRefresh={refetchUser} />
            <UserMenu user={user} />
          </div>
        </header>

        {/* Body Content */}
        <div className="p-6 space-y-6 max-w-7xl mx-auto w-full">
          {/* Top Banner / Actions */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h1 className="text-xl font-bold text-white tracking-tight">Campaign Scheduler</h1>
              <p className="text-xs text-gray-400 mt-0.5">
                Multi-sender rate-limited cold outreach with BullMQ delayed queues.
              </p>
            </div>

            <Link
              href="/compose"
              className="inline-flex items-center space-x-2 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-sm font-semibold text-white shadow-lg shadow-blue-600/30 transition-colors shrink-0"
            >
              <Plus className="h-4 w-4" />
              <span>Compose Campaign</span>
            </Link>
          </div>

          {/* Live Redis Quota Bars */}
          <SenderQuotaBars />

          {/* Table Container */}
          <div className="rounded-2xl border border-gray-800 bg-[#0e1626]/80 overflow-hidden shadow-sm">
            {/* Tabs */}
            <div className="flex items-center justify-between border-b border-gray-800 px-4 pt-3">
              <div className="flex space-x-4">
                <button
                  onClick={() => {
                    setActiveTab('scheduled');
                    setPage(1);
                  }}
                  className={`pb-3 text-xs font-semibold flex items-center space-x-1.5 border-b-2 transition-colors ${
                    activeTab === 'scheduled'
                      ? 'border-blue-500 text-blue-400'
                      : 'border-transparent text-gray-400 hover:text-gray-200'
                  }`}
                >
                  <Clock className="h-3.5 w-3.5" />
                  <span>Scheduled & Rate-Limited</span>
                </button>

                <button
                  onClick={() => {
                    setActiveTab('sent');
                    setPage(1);
                  }}
                  className={`pb-3 text-xs font-semibold flex items-center space-x-1.5 border-b-2 transition-colors ${
                    activeTab === 'sent'
                      ? 'border-blue-500 text-blue-400'
                      : 'border-transparent text-gray-400 hover:text-gray-200'
                  }`}
                >
                  <Send className="h-3.5 w-3.5" />
                  <span>Sent Dispatches</span>
                </button>
              </div>

              {pagination && (
                <div className="text-[11px] text-gray-400 pb-3">
                  Showing {emails.length} of {pagination.total} emails
                </div>
              )}
            </div>

            {/* Email List */}
            <EmailList
              emails={emails}
              isLoading={isLoading}
              onRefresh={refetch}
              emptyTitle={
                activeTab === 'scheduled'
                  ? 'No scheduled or rate-limited emails'
                  : 'No sent emails yet'
              }
            />

            {/* Pagination footer */}
            {pagination && pagination.totalPages > 1 && (
              <div className="flex justify-between items-center p-3 border-t border-gray-800 text-xs text-gray-400">
                <button
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={page <= 1}
                  className="px-3 py-1 rounded bg-gray-800 hover:bg-gray-700 disabled:opacity-40"
                >
                  Previous
                </button>
                <span>
                  Page {page} of {pagination.totalPages}
                </span>
                <button
                  onClick={() => setPage((p) => Math.min(pagination.totalPages, p + 1))}
                  disabled={page >= pagination.totalPages}
                  className="px-3 py-1 rounded bg-gray-800 hover:bg-gray-700 disabled:opacity-40"
                >
                  Next
                </button>
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}

