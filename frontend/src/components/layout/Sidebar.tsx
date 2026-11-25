'use client';

import React from 'react';
import Link from 'next/link';
import { Clock, Send } from 'lucide-react';
import { UserMenu } from './UserMenu';
import { SlackConnectBtn } from './SlackConnectBtn';
import { SenderQuotaBars } from '../widgets/SenderQuotaBars';
import { User, SlackStatus } from '../../types';

export interface SidebarProps {
  user: User | null;
  isLoadingUser?: boolean;
  slackStatus?: SlackStatus | null;
  activeTab: 'scheduled' | 'sent';
  onTabChange: (tab: 'scheduled' | 'sent') => void;
  activeView?: 'list' | 'compose' | 'detail' | 'queue';
  onViewChange?: (view: 'list' | 'compose' | 'detail' | 'queue') => void;
  scheduledCount?: number;
  sentCount?: number;
  onRefreshSlack?: () => void;
  onComposeClick?: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  user,
  isLoadingUser = false,
  slackStatus,
  activeTab,
  onTabChange,
  activeView = 'list',
  onViewChange,
  scheduledCount = 0,
  sentCount = 0,
  onRefreshSlack,
  onComposeClick,
}) => {
  const isScheduledActive = (activeView === 'list' || !activeView) && activeTab === 'scheduled';
  const isSentActive = (activeView === 'list' || !activeView) && activeTab === 'sent';

  return (
    <aside className="w-64 border-r border-zinc-200/80 bg-white flex flex-col p-4 shrink-0 h-screen sticky top-0 overflow-y-auto">
      <div className="shrink-0 space-y-4">
        <div className="flex items-center justify-start px-0 pt-1 pb-1">
          <Link href="/dashboard" className="inline-block">
            <img
              src="/dispatch.svg"
              alt="Dispatch"
              className="h-10 w-auto object-contain object-left cursor-pointer"
            />
          </Link>
        </div>

        <UserMenu user={user} isLoading={isLoadingUser} />

        {onComposeClick ? (
          <button
            type="button"
            onClick={onComposeClick}
            className="w-full border-[1.5px] border-[#00a854] text-[#00a854] hover:bg-[#00a854]/5 active:bg-[#00a854]/10 rounded-full py-2 px-4 text-center text-[13px] font-medium tracking-[-0.01em] transition-all shadow-xs flex items-center justify-center cursor-pointer"
          >
            <span>Compose</span>
          </button>
        ) : (
          <Link
            href="/compose"
            className="w-full border-[1.5px] border-[#00a854] text-[#00a854] hover:bg-[#00a854]/5 active:bg-[#00a854]/10 rounded-full py-2 px-4 text-center text-[13px] font-medium tracking-[-0.01em] transition-all shadow-xs flex items-center justify-center"
          >
            <span>Compose</span>
          </Link>
        )}

        <div className="space-y-1 pt-2">
          <p className="text-xs font-medium text-zinc-400 px-3 mb-1.5">
            CORE
          </p>

          <button
            type="button"
            onClick={() => {
              onTabChange('scheduled');
              if (onViewChange) onViewChange('list');
            }}
            className={`w-full flex items-center justify-between rounded-xl px-3.5 py-2 text-[13px] font-medium tracking-[-0.01em] transition-colors cursor-pointer ${
              isScheduledActive
                ? 'bg-[#dff5e5] text-[#0d0d0d] font-semibold shadow-xs'
                : 'text-zinc-600 hover:text-zinc-900 hover:bg-zinc-100 font-medium'
            }`}
          >
            <div className="flex items-center gap-2">
              <Clock className="h-3.5 w-3.5" />
              <span>Scheduled</span>
            </div>
            <span
              className={`text-xs tabular-nums ${
                isScheduledActive ? 'text-[#0d0d0d] font-semibold' : 'text-zinc-400'
              }`}
            >
              {scheduledCount}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              onTabChange('sent');
              if (onViewChange) onViewChange('list');
            }}
            className={`w-full flex items-center justify-between rounded-xl px-3.5 py-2 text-[13px] font-medium tracking-[-0.01em] transition-colors cursor-pointer ${
              isSentActive
                ? 'bg-[#dff5e5] text-[#0d0d0d] font-semibold shadow-xs'
                : 'text-zinc-600 hover:text-zinc-900 hover:bg-zinc-100 font-medium'
            }`}
          >
            <div className="flex items-center gap-2">
              <Send className="h-3.5 w-3.5" />
              <span>Sent</span>
            </div>
            <span
              className={`text-xs tabular-nums ${
                isSentActive ? 'text-[#0d0d0d] font-semibold' : 'text-zinc-400'
              }`}
            >
              {sentCount}
            </span>
          </button>
        </div>

        <div className="pt-2">
          <SenderQuotaBars />
        </div>
      </div>

      {user && slackStatus && (
        <div className="mt-auto shrink-0 pt-4">
          <SlackConnectBtn status={slackStatus} onRefresh={onRefreshSlack} />
        </div>
      )}
    </aside>
  );
};
