'use client';

import React from 'react';
import { useSenderQuotas } from '../../hooks/useDashboardData';
import { Gauge } from 'lucide-react';

export const SenderQuotaBars: React.FC = () => {
  const { data, isLoading } = useSenderQuotas();
  const quotas = data?.quotas || [];

  if (isLoading) {
    return (
      <div className="space-y-2 px-1">
        <div className="h-3 bg-zinc-200/60 rounded animate-pulse w-20" />
        <div className="h-9 bg-zinc-100 rounded-xl animate-pulse" />
      </div>
    );
  }

  if (quotas.length === 0) {
    return null;
  }

  return (
    <div className="space-y-2 px-1">
      <div className="flex items-center justify-between text-[10px] font-bold tracking-wider text-zinc-400 uppercase">
        <span className="flex items-center gap-1">
          <Gauge className="h-3 w-3 text-zinc-400" />
          <span>Senders</span>
        </span>
        <span className="text-[9px] font-medium text-emerald-600 bg-emerald-50 px-1.5 py-0.2 rounded-full border border-emerald-100">
          Redis Live
        </span>
      </div>

      <div className="space-y-2">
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
              className="bg-white border border-zinc-200/70 rounded-xl p-2.5 shadow-sm space-y-1.5 hover:border-zinc-300 transition-colors"
            >
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-semibold text-zinc-800 truncate max-w-[120px]" title={sender.email}>
                  {sender.displayName || sender.email.split('@')[0]}
                </span>
                <span className="font-mono text-[10px] text-zinc-500 tabular-nums">
                  {used} / {limit}/h
                </span>
              </div>

              <div className="h-1.5 w-full bg-zinc-100 rounded-full overflow-hidden">
                <div
                  className={`h-full transition-all duration-500 rounded-full ${barColor}`}
                  style={{ width: `${percentage}%` }}
                />
              </div>

              <div className="flex justify-between items-center text-[9px] text-zinc-400 font-medium">
                <span>{percentage}% used</span>
                <span>resets in {minutesLeft}m</span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
