'use client';

import React from 'react';
import { useSenders } from '../../hooks/useSenders';
import { Gauge, Radio } from 'lucide-react';

export const SenderQuotaBars: React.FC = () => {
  const { data, isLoading } = useSenders();

  const quotas = data?.quotas || [];

  return (
    <div className="rounded-2xl border border-gray-800 bg-[#0e1626]/80 p-5 shadow-sm">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center space-x-2">
          <div className="h-7 w-7 rounded-lg bg-blue-600/20 text-blue-400 flex items-center justify-center">
            <Gauge className="h-4 w-4" />
          </div>
          <h2 className="text-sm font-bold text-gray-200">Live Sender Quotas (Hourly)</h2>
        </div>
        <div className="flex items-center space-x-1.5 text-[11px] font-semibold text-emerald-400">
          <Radio className="h-3 w-3 animate-pulse" />
          <span>Live Redis Meter</span>
        </div>
      </div>

      {isLoading ? (
        <div className="space-y-3">
          <div className="h-8 bg-gray-800/60 rounded animate-pulse" />
          <div className="h-8 bg-gray-800/60 rounded animate-pulse" />
        </div>
      ) : quotas.length === 0 ? (
        <p className="text-xs text-gray-500">No active senders configured.</p>
      ) : (
        <div className="space-y-4">
          {quotas.map((sender) => {
            const isNearLimit = sender.percentageUsed >= 80;
            const isAtLimit = sender.percentageUsed >= 100;

            const barColor = isAtLimit
              ? 'bg-rose-500'
              : isNearLimit
              ? 'bg-amber-500'
              : 'bg-blue-500';

            return (
              <div key={sender.senderId} className="space-y-1.5">
                <div className="flex justify-between items-center text-xs">
                  <span className="font-semibold text-gray-300">
                    {sender.displayName}{' '}
                    <span className="text-[11px] text-gray-500 font-mono">({sender.email})</span>
                  </span>
                  <span className="text-[11px] font-mono text-gray-400">
                    <span className="text-white font-bold">{sender.currentHourUsage}</span> /{' '}
                    {sender.hourlyLimit} per hr ({sender.percentageUsed}%)
                  </span>
                </div>

                <div className="h-2 w-full rounded-full bg-gray-800 overflow-hidden">
                  <div
                    className={`h-full transition-all duration-500 ${barColor}`}
                    style={{ width: `${Math.min(100, sender.percentageUsed)}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

