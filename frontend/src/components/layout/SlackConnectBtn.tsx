'use client';

import React, { useState } from 'react';
import { Slack, CheckCircle2, X } from 'lucide-react';
import { SlackIntegration } from '../../types';
import { fetchApi } from '../../lib/api';

export interface SlackConnectBtnProps {
  integration?: SlackIntegration | null;
  onRefresh?: () => void;
}

export const SlackConnectBtn: React.FC<SlackConnectBtnProps> = ({ integration, onRefresh }) => {
  const [isDisconnecting, setIsDisconnecting] = useState(false);

  const handleDisconnect = async () => {
    setIsDisconnecting(true);
    try {
      await fetchApi('/api/slack/disconnect', { method: 'DELETE' });
      if (onRefresh) onRefresh();
    } catch (e) {
      console.error(e);
    } finally {
      setIsDisconnecting(false);
    }
  };

  const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000';

  if (integration) {
    return (
      <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-emerald-950/70 border border-emerald-800/80 text-emerald-400 text-xs font-medium">
        <Slack className="h-3.5 w-3.5" />
        <span>#{integration.channelName}</span>
        <button
          onClick={handleDisconnect}
          disabled={isDisconnecting}
          title="Disconnect Slack"
          className="hover:text-rose-400 transition-colors"
        >
          <X className="h-3 w-3" />
        </button>
      </div>
    );
  }

  return (
    <a
      href={`${API_URL}/api/slack/connect`}
      className="inline-flex items-center space-x-1.5 px-3 py-1 rounded-full bg-gray-800/80 hover:bg-gray-700/80 border border-gray-700 text-gray-300 text-xs font-medium transition-colors"
    >
      <Slack className="h-3.5 w-3.5 text-purple-400" />
      <span>Connect Slack Alerts</span>
    </a>
  );
};

