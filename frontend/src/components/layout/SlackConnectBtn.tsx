'use client';

import React, { useState } from 'react';
import Image from 'next/image';
import { X, Loader2 } from 'lucide-react';
import { SlackStatus } from '../../types';
import { disconnectSlack, fetchApi } from '../../lib/api';
import { toast } from 'sonner';

export interface SlackConnectBtnProps {
  status?: SlackStatus | null;
  onRefresh?: () => void;
}

export const SlackConnectBtn: React.FC<SlackConnectBtnProps> = ({ status, onRefresh }) => {
  const [isDisconnecting, setIsDisconnecting] = useState(false);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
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
          <Image src="/Slack.webp" alt="" width={16} height={16} className="shrink-0" />
          <span className="font-medium truncate text-xs" title={status.teamName}>
            {status.channelName || 'Slack connected'}
          </span>
        </div>
        <button
          type="button"
          onClick={handleDisconnect}
          disabled={isDisconnecting}
          title="Disconnect Slack Alerts"
          aria-label="Disconnect Slack alerts"
          className="text-zinc-400 hover:text-rose-600 transition-colors p-1 rounded-full hover:bg-emerald-100/50 cursor-pointer"
        >
          {isDisconnecting ? <Loader2 className="h-3 w-3 animate-spin" /> : <X className="h-3 w-3" />}
        </button>
      </div>
    );
  }

  if (status?.localWebhookSetup) {
    if (!editing) return <button type="button" onClick={() => setEditing(true)}
      className="flex w-full items-center justify-center gap-2 rounded-full border bg-white px-4 py-2 text-xs font-semibold">
      <Image src="/Slack.webp" alt="" width={16} height={16} />Connect Slack
    </button>;

    return <form className="space-y-2 rounded-xl border bg-white p-3 text-xs" onSubmit={async event => {
      event.preventDefault();
      const webhookUrl = new FormData(event.currentTarget).get('webhookUrl');
      setSaving(true);
      try {
        await fetchApi('/api/slack/webhook', { method: 'POST', body: JSON.stringify({ webhookUrl }) });
        await onRefresh?.();
        setEditing(false);
        toast.success('Slack webhook saved');
      } catch (err) {
        toast.error(err instanceof Error ? err.message : 'Could not save Slack webhook');
      } finally {
        setSaving(false);
      }
    }}>
      <label className="block font-medium">Slack incoming webhook
        <input required type="password" name="webhookUrl" autoComplete="off" placeholder="https://hooks.slack.com/…"
          className="mt-1 w-full rounded-md border px-2 py-1.5" />
      </label>
      <a href="https://docs.slack.dev/messaging/sending-messages-using-incoming-webhooks/" target="_blank"
        rel="noreferrer" className="block underline">Get a webhook for your channel</a>
      <div className="flex gap-3">
        <button disabled={saving} type="submit" className="font-semibold">{saving ? 'Saving…' : 'Save webhook'}</button>
        <button disabled={saving} type="button" onClick={() => setEditing(false)}>Cancel</button>
      </div>
    </form>;
  }

  return (
    <a
      href={`${API_URL}/api/slack/connect`}
      className="w-full bg-white hover:bg-zinc-50/90 border border-zinc-200/90 rounded-full px-4 py-2 flex items-center justify-center gap-2 text-xs font-semibold text-zinc-800 shadow-2xs hover:shadow-xs transition-all duration-150 group cursor-pointer"
    >
      <Image src="/Slack.webp" alt="" width={16} height={16} className="shrink-0 group-hover:scale-105 transition-transform" />
      <span>Connect Slack</span>
    </a>
  );
};
