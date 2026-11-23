'use client';

import React from 'react';
import Link from 'next/link';
import { Clock, Send, Sparkles } from 'lucide-react';
import { UserMenu } from './UserMenu';
import { SlackConnectBtn } from './SlackConnectBtn';
import { SenderQuotaBars } from '../widgets/SenderQuotaBars';
import { User, SlackStatus } from '../../types';

export interface SidebarProps {
  user: User | null;
  slackStatus?: SlackStatus | null;
  activeTab: 'scheduled' | 'sent';
  onTabChange: (tab: 'scheduled' | 'sent') => void;
  scheduledCount?: number;
  sentCount?: number;
  onRefreshSlack?: () => void;
  onComposeClick?: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  user,
  slackStatus,
  activeTab,
  onTabChange,
  scheduledCount = 0,
  sentCount = 0,
  onRefreshSlack,
  onComposeClick,
}) => {
  return (
    <aside className="w-64 border-r border-zinc-200/80 bg-white flex flex-col justify-between p-4 shrink-0 h-screen sticky top-0 overflow-y-auto">
      <div className="space-y-4">
        <div className="flex items-center px-2 pt-2">
          <div className="font-mono text-2xl font-black tracking-tight text-zinc-900 select-none">
            0N8
          </div>
        </div>

        <UserMenu user={user} />

        {onComposeClick ? (
          <button
            onClick={onComposeClick}
            className="w-full border-[1.5px] border-[#00a854] text-[#00a854] hover:bg-[#00a854]/5 active:bg-[#00a854]/10 rounded-full py-2 px-4 text-center text-xs font-semibold transition-all shadow-sm flex items-center justify-center gap-1.5"
          >
            <Sparkles className="h-3.5 w-3.5 text-[#00a854]" />
            <span>Compose</span>
          </button>
        ) : (
          <Link
            href="/compose"
            className="w-full border-[1.5px] border-[#00a854] text-[#00a854] hover:bg-[#00a854]/5 active:bg-[#00a854]/10 rounded-full py-2 px-4 text-center text-xs font-semibold transition-all shadow-sm flex items-center justify-center gap-1.5"
          >
            <Sparkles className="h-3.5 w-3.5 text-[#00a854]" />
            <span>Compose</span>
          </Link>
        )}

        <div className="space-y-1 pt-2">
          <p className="text-[10px] font-bold tracking-wider text-zinc-400 uppercase px-2 mb-2">
            CORE
          </p>

          <button
            onClick={() => onTabChange('scheduled')}
            className={`w-full flex items-center justify-between rounded-full px-3.5 py-2 text-xs transition-colors ${
              activeTab === 'scheduled'
                ? 'bg-[#dff5e5] text-zinc-900 font-semibold shadow-xs'
                : 'text-zinc-600 hover:text-zinc-900 hover:bg-zinc-100 font-medium'
            }`}
          >
            <div className="flex items-center gap-2">
              <Clock className="h-3.5 w-3.5" />
              <span>Scheduled</span>
            </div>
            <span
              className={`text-xs tabular-nums ${
                activeTab === 'scheduled' ? 'text-zinc-900 font-semibold' : 'text-zinc-400'
              }`}
            >
              {scheduledCount}
            </span>
          </button>

          <button
            onClick={() => onTabChange('sent')}
            className={`w-full flex items-center justify-between rounded-full px-3.5 py-2 text-xs transition-colors ${
              activeTab === 'sent'
                ? 'bg-[#dff5e5] text-zinc-900 font-semibold shadow-xs'
                : 'text-zinc-600 hover:text-zinc-900 hover:bg-zinc-100 font-medium'
            }`}
          >
            <div className="flex items-center gap-2">
              <Send className="h-3.5 w-3.5" />
              <span>Sent</span>
            </div>
            <span
              className={`text-xs tabular-nums ${
                activeTab === 'sent' ? 'text-zinc-900 font-semibold' : 'text-zinc-400'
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

      <div className="space-y-2 pt-4 border-t border-zinc-100">
        <SlackConnectBtn status={slackStatus} onRefresh={onRefreshSlack} />

        <div className="text-center pt-1">
          <a
            href="http://localhost:4000/admin/queues"
            target="_blank"
            rel="noreferrer"
            className="text-[10px] text-zinc-400 hover:text-zinc-600 transition-colors font-mono"
          >
            Bull Board Telemetry ↗
          </a>
        </div>
      </div>
    </aside>
  );
};
