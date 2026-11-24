'use client';

import React, { useState } from 'react';
import { useSenderQuotas } from '../../hooks/useDashboardData';
import { ChevronDown } from 'lucide-react';

export const SenderQuotaBars: React.FC = () => {
  const [isExpanded, setIsExpanded] = useState(false);
  const { data, isLoading } = useSenderQuotas();
  const quotas = data?.quotas || [];

  if (isLoading) {
    return (
      <div className="space-y-2 px-3">
        <div className="h-3 bg-zinc-200/60 rounded animate-pulse w-20" />
      </div>
    );
  }

  if (quotas.length === 0) {
    return null;
  }

  return (
    <div className="space-y-2">
      <button
        type="button"
        onClick={() => setIsExpanded(!isExpanded)}
        className="w-full flex items-center justify-between px-3 py-1 text-xs font-medium text-zinc-400 hover:text-zinc-600 transition-colors cursor-pointer select-none group"
        aria-expanded={isExpanded}
        title={isExpanded ? 'Collapse senders' : 'Expand senders'}
      >
        <span className="uppercase font-medium text-zinc-400 group-hover:text-zinc-600 transition-colors">
          SENDERS ({quotas.length})
        </span>
        <ChevronDown
          className={`h-3.5 w-3.5 text-zinc-400 transition-transform duration-200 ease-out group-hover:text-zinc-600 ${
            isExpanded ? 'rotate-180 text-zinc-600' : ''
          }`}
        />
      </button>

      {isExpanded && (
        <div className="space-y-2 px-1 pt-1 transition-all">
          {quotas.map((sender) => {
            const used = sender.used ?? sender.currentHourUsage ?? 0;
            const limit = sender.limit ?? sender.hourlyLimit ?? 50;
            const percentage = sender.percentageUsed ?? Math.min(100, Math.round((used / Math.max(1, limit)) * 100));

            const minutesLeft =
              sender.minutesUntilReset ??
              (sender.resetsAt
                ? Math.max(0, Math.round((new Date(sender.resetsAt).getTime() - Date.now()) / 60000))
                : 60);

            const isAtLimit = percentage >= 100;
            const isNearLimit = percentage >= 80;

            const barColor = isAtLimit
              ? 'bg-rose-500'
              : isNearLimit
              ? 'bg-amber-500'
              : 'bg-[#00a854]';

            const senderKey = sender.id || sender.senderId || sender.email;

            return (
              <div
                key={senderKey}
                className="bg-white border border-zinc-200/80 rounded-xl p-3 shadow-2xs space-y-2 hover:border-zinc-300 transition-colors"
              >
                <div className="flex items-center justify-between text-[13px] tracking-[-0.01em]">
                  <span className="font-medium text-[#0d0d0d] truncate max-w-[130px]" title={sender.email}>
                    {sender.displayName || sender.email.split('@')[0]}
                  </span>
                  <span className="text-xs text-zinc-500 tabular-nums">
                    {used} / {limit}/h
                  </span>
                </div>

                <div className="h-1.5 w-full bg-zinc-100 rounded-full overflow-hidden">
                  <div
                    className={`h-full transition-all duration-500 rounded-full ${barColor}`}
                    style={{ width: `${percentage}%` }}
                  />
                </div>

                <div className="flex justify-between items-center text-xs text-zinc-400 font-normal">
                  <span>{percentage}% used</span>
                  <span>resets in {minutesLeft}m</span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
