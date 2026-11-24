'use client';

import React, { useState } from 'react';
import { Slack, X, Loader2 } from 'lucide-react';
import { SlackStatus } from '../../types';
import { disconnectSlack } from '../../lib/api';
import { toast } from 'sonner';

export interface SlackConnectBtnProps {
  status?: SlackStatus | null;
  onRefresh?: () => void;
}

export const SlackConnectBtn: React.FC<SlackConnectBtnProps> = ({ status, onRefresh }) => {
  const [isDisconnecting, setIsDisconnecting] = useState(false);
  const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';

  const handleDisconnect = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDisconnecting(true);
    try {
      await disconnectSlack();
      toast.success('Slack disconnected');
      if (onRefresh) onRefresh();
    } catch (err: any) {
      toast.error(err.message || 'Failed to disconnect Slack');
    } finally {
      setIsDisconnecting(false);
    }
  };

  if (status?.connected) {
    return (
      <div className="w-full bg-[#f4fbf6] border border-emerald-200/80 rounded-full px-3.5 py-2 flex items-center justify-between text-xs text-emerald-900 shadow-2xs">
        <div className="flex items-center gap-2 truncate">
          <Slack className="h-3.5 w-3.5 text-[#00a854] shrink-0" />
          <span className="font-medium truncate text-xs">#{status.channelName || 'general'}</span>
        </div>
        <button
          type="button"
          onClick={handleDisconnect}
          disabled={isDisconnecting}
          title="Disconnect Slack Alerts"
          className="text-zinc-400 hover:text-rose-600 transition-colors p-1 rounded-full hover:bg-emerald-100/50 cursor-pointer"
        >
          {isDisconnecting ? <Loader2 className="h-3 w-3 animate-spin" /> : <X className="h-3 w-3" />}
        </button>
      </div>
    );
  }

  return (
    <a
      href={`${API_URL}/api/slack/connect`}
      className="w-full bg-white hover:bg-zinc-50/90 border border-zinc-200/90 rounded-full px-4 py-2 flex items-center justify-center gap-2 text-xs font-semibold text-zinc-800 shadow-2xs hover:shadow-xs transition-all duration-150 group cursor-pointer"
    >
      <Slack className="h-3.5 w-3.5 text-[#4A154B] group-hover:scale-105 transition-transform" />
      <span>Connect Slack</span>
    </a>
  );
};
