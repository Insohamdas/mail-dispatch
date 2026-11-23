'use client';

import React from 'react';
import { EmailStatus } from '../../types';
import { Clock } from 'lucide-react';
import { formatScheduleTime } from '../../lib/utils';

export interface StatusBadgeProps {
  status: EmailStatus;
  scheduledAt?: string | Date;
  sentAt?: string | Date | null;
}

export const StatusBadge: React.FC<StatusBadgeProps> = ({ status, scheduledAt, sentAt }) => {
  if (status === 'SCHEDULED' || status === 'RATE_LIMITED') {
    const formatted = scheduledAt ? formatScheduleTime(scheduledAt) : 'Scheduled';
    return (
      <span className="bg-[#fef3c7] text-[#92400e] border border-[#fde68a] text-[11px] font-medium px-2.5 py-0.5 rounded-full inline-flex items-center gap-1 shrink-0">
        <Clock className="h-3 w-3 text-[#d97706]" />
        <span>{status === 'RATE_LIMITED' ? `Rate Limited (${formatted})` : formatted}</span>
      </span>
    );
  }

  if (status === 'SENT') {
    return (
      <span className="bg-[#f4f5f6] text-zinc-600 border border-zinc-200 text-[11px] font-medium px-2.5 py-0.5 rounded-full inline-flex items-center gap-1 shrink-0">
        <span>Sent</span>
      </span>
    );
  }

  if (status === 'FAILED') {
    return (
      <span className="bg-rose-50 text-rose-700 border border-rose-200 text-[11px] font-medium px-2.5 py-0.5 rounded-full inline-flex items-center gap-1 shrink-0">
        <span>Failed</span>
      </span>
    );
  }

  if (status === 'SENDING') {
    return (
      <span className="bg-blue-50 text-blue-700 border border-blue-200 text-[11px] font-medium px-2.5 py-0.5 rounded-full inline-flex items-center gap-1 animate-pulse shrink-0">
        <span>Sending</span>
      </span>
    );
  }

  return (
    <span className="bg-zinc-100 text-zinc-600 border border-zinc-200 text-[11px] font-medium px-2.5 py-0.5 rounded-full inline-flex items-center gap-1 shrink-0">
      <span>{status}</span>
    </span>
  );
};
