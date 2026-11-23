'use client';

import React, { useState } from 'react';
import { EmailItem } from '../../types';
import { StatusBadge } from './StatusBadge';
import { Star, ExternalLink, RotateCcw } from 'lucide-react';
import { retryEmail } from '../../lib/api';
import { toast } from 'sonner';

export interface EmailRowProps {
  email: EmailItem;
  onSelect?: (email: EmailItem) => void;
  onRefresh?: () => void;
}

export const EmailRow: React.FC<EmailRowProps> = ({ email, onSelect, onRefresh }) => {
  const [isStarred, setIsStarred] = useState(false);
  const [isRetrying, setIsRetrying] = useState(false);

  const handleStarClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    setIsStarred(!isStarred);
  };

  const handleRetry = async (e: React.MouseEvent) => {
    e.stopPropagation();
    setIsRetrying(true);
    try {
      await retryEmail(email.id);
      toast.success('Email re-queued for dispatch');
      if (onRefresh) onRefresh();
    } catch (err: any) {
      toast.error(err.message || 'Retry failed');
    } finally {
      setIsRetrying(false);
    }
  };

  const rawSnippet = email.bodySnippet || email.body || '';
  const cleanSnippet = rawSnippet.replace(/<[^>]*>?/gm, '').trim();

  return (
    <div
      onClick={() => onSelect && onSelect(email)}
      className="flex items-center justify-between py-3 px-4 border-b border-zinc-100 hover:bg-[#fcfdfd] cursor-pointer transition-colors group text-xs select-none"
    >
      <div className="flex items-center gap-3 min-w-0 flex-1 mr-4">
        <span className="font-semibold text-zinc-900 w-40 shrink-0 truncate">
          To: {email.recipient}
        </span>

        <StatusBadge
          status={email.status}
          scheduledAt={email.scheduledAt}
          sentAt={email.sentAt}
        />

        <div className="flex items-center min-w-0 truncate ml-2">
          <span className="font-semibold text-zinc-900 shrink-0 truncate max-w-[260px]">
            {email.subject}
          </span>
          {cleanSnippet && (
            <span className="text-zinc-400 truncate ml-1.5 font-normal">
              - {cleanSnippet}
            </span>
          )}
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        {email.previewUrl && (
          <a
            href={email.previewUrl}
            target="_blank"
            rel="noreferrer"
            onClick={(e) => e.stopPropagation()}
            className="opacity-0 group-hover:opacity-100 transition-opacity text-[11px] font-semibold text-emerald-600 hover:text-emerald-700 bg-emerald-50 hover:bg-emerald-100 px-2 py-0.5 rounded-full border border-emerald-200 inline-flex items-center gap-1"
          >
            <span>Preview ↗</span>
          </a>
        )}

        {email.status === 'FAILED' && (
          <button
            onClick={handleRetry}
            disabled={isRetrying}
            className="opacity-0 group-hover:opacity-100 transition-opacity text-[11px] font-semibold text-rose-600 hover:text-rose-700 bg-rose-50 px-2 py-0.5 rounded-full border border-rose-200 inline-flex items-center gap-1"
          >
            <RotateCcw className={`h-2.5 w-2.5 ${isRetrying ? 'animate-spin' : ''}`} />
            <span>Retry</span>
          </button>
        )}

        <button
          onClick={handleStarClick}
          className="p-1 rounded hover:bg-zinc-100 text-zinc-300 hover:text-zinc-500 transition-colors"
        >
          <Star
            className={`h-4 w-4 transition-colors ${
              isStarred ? 'fill-amber-400 text-amber-400' : 'text-zinc-300'
            }`}
          />
        </button>
      </div>
    </div>
  );
};
