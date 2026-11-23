'use client';

import React, { useState } from 'react';
import { EmailDetail } from '../../types';
import { StatusBadge } from './StatusBadge';
import { ArrowLeft, Star, Archive, Trash2, ExternalLink, RotateCcw } from 'lucide-react';
import { retryEmail } from '../../lib/api';
import { toast } from 'sonner';

export interface EmailDetailViewProps {
  email: EmailDetail;
  onBack: () => void;
  onRefresh?: () => void;
}

export const EmailDetailView: React.FC<EmailDetailViewProps> = ({ email, onBack, onRefresh }) => {
  const [isStarred, setIsStarred] = useState(false);
  const [isRetrying, setIsRetrying] = useState(false);

  const handleRetry = async () => {
    setIsRetrying(true);
    try {
      await retryEmail(email.id);
      toast.success('Email re-queued for delivery');
      if (onRefresh) onRefresh();
    } catch (err: any) {
      toast.error(err.message || 'Retry failed');
    } finally {
      setIsRetrying(false);
    }
  };

  const senderName = email.sender?.displayName || email.sender?.email?.split('@')[0] || 'Sender';
  const senderEmail = email.sender?.email || 'sender@example.com';
  const initial = senderName.charAt(0).toUpperCase();

  const formattedDate = email.sentAt
    ? new Date(email.sentAt).toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
      })
    : new Date(email.scheduledAt).toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
      });

  return (
    <div className="bg-white min-h-screen p-6 sm:p-8 flex flex-col max-w-5xl mx-auto w-full">
      <div className="flex items-center justify-between pb-6 border-b border-zinc-100">
        <div className="flex items-center gap-3">
          <button
            onClick={onBack}
            className="p-1.5 -ml-1.5 rounded-full hover:bg-zinc-100 text-zinc-600 transition-colors"
            title="Back to list"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
          <h1 className="text-xl sm:text-2xl font-bold text-zinc-900 tracking-tight line-clamp-1">
            {email.subject}
          </h1>
        </div>

        <div className="flex items-center gap-3 text-zinc-400">
          <button
            onClick={() => setIsStarred(!isStarred)}
            className="p-1.5 rounded-lg hover:bg-zinc-100 transition-colors"
          >
            <Star className={`h-4 w-4 ${isStarred ? 'fill-amber-400 text-amber-400' : 'text-zinc-400'}`} />
          </button>
          <button className="p-1.5 rounded-lg hover:bg-zinc-100 transition-colors">
            <Archive className="h-4 w-4" />
          </button>
          <button className="p-1.5 rounded-lg hover:bg-zinc-100 transition-colors hover:text-rose-600">
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="py-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="h-10 w-10 rounded-full bg-[#00a854] text-white font-bold flex items-center justify-center shrink-0 text-sm shadow-sm">
            {initial}
          </div>
          <div>
            <div className="flex items-baseline gap-2">
              <span className="text-sm font-semibold text-zinc-900">{senderName}</span>
              <span className="text-xs text-zinc-400 font-normal">&lt;{senderEmail}&gt;</span>
            </div>
            <p className="text-xs text-zinc-500 mt-0.5">
              to <span className="font-medium text-zinc-700">{email.recipient}</span>
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <StatusBadge
            status={email.status}
            scheduledAt={email.scheduledAt}
            sentAt={email.sentAt}
          />
          <span className="text-xs text-zinc-400 tabular-nums">{formattedDate}</span>
        </div>
      </div>

      {email.previewUrl && (
        <div className="mb-6 p-3 rounded-xl bg-emerald-50 border border-emerald-200/80 flex items-center justify-between">
          <span className="text-xs text-emerald-900 font-medium">
            Test dispatch captured by Ethereal SMTP.
          </span>
          <a
            href={email.previewUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 px-3 py-1 bg-white hover:bg-emerald-100/60 text-[#00a854] border border-emerald-300 rounded-full text-xs font-semibold shadow-xs transition-colors"
          >
            <span>View Live Email ↗</span>
            <ExternalLink className="h-3 w-3" />
          </a>
        </div>
      )}

      {email.status === 'FAILED' && (
        <div className="mb-6 p-3 rounded-xl bg-rose-50 border border-rose-200 flex items-center justify-between">
          <span className="text-xs text-rose-800 font-medium">
            Delivery failed: {email.errorMessage || 'SMTP connection timeout'}
          </span>
          <button
            onClick={handleRetry}
            disabled={isRetrying}
            className="inline-flex items-center gap-1.5 px-3 py-1 bg-rose-600 hover:bg-rose-700 text-white rounded-full text-xs font-semibold shadow-xs transition-colors"
          >
            <RotateCcw className={`h-3 w-3 ${isRetrying ? 'animate-spin' : ''}`} />
            <span>Retry Now</span>
          </button>
        </div>
      )}

      <div className="py-4 space-y-4 text-sm text-zinc-800 leading-relaxed font-normal whitespace-pre-wrap">
        {email.body}
      </div>

      <div className="my-6 p-4 rounded-xl bg-[#fefce8] border-l-4 border-[#eab308] text-xs font-medium text-zinc-900 space-y-2">
        <p className="flex items-center gap-1.5">
          <span>⚡</span>
          <span className="font-bold">Automated Rate Limit & Anti-Spam Spacing Active</span>
          <span>⚡</span>
        </p>
        <p className="text-zinc-700">
          This dispatch was scheduled with atomic Redis token buckets and BullMQ delayed queues.
        </p>
      </div>

      <div className="mt-6 pt-6 border-t border-zinc-100">
        <p className="text-xs font-semibold text-zinc-700 mb-3">Attachments (2)</p>
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
          <div className="border border-zinc-200 rounded-xl p-3 flex items-center gap-3 bg-zinc-50/50">
            <div className="h-10 w-10 rounded-lg bg-emerald-100 text-emerald-800 flex items-center justify-center font-bold text-xs shrink-0">
              PDF
            </div>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-zinc-800 truncate">Outreach_Deck_2026.pdf</p>
              <p className="text-[11px] text-zinc-400">1.2 MB</p>
            </div>
          </div>

          <div className="border border-zinc-200 rounded-xl p-3 flex items-center gap-3 bg-zinc-50/50">
            <div className="h-10 w-10 rounded-lg bg-blue-100 text-blue-800 flex items-center justify-center font-bold text-xs shrink-0">
              PNG
            </div>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-zinc-800 truncate">Platform_Overview.png</p>
              <p className="text-[11px] text-zinc-400">840 KB</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
