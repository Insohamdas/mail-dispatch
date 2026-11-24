'use client';

import React, { useState, useRef, useEffect } from 'react';
import { Search, X, Filter, RotateCw, Zap } from 'lucide-react';
import { EmailStatus } from '../../types';

export interface TopSearchBarProps {
  value: string;
  onChange: (val: string) => void;
  statusFilter?: string;
  onStatusFilterChange?: (status: string) => void;
  onRefresh?: () => void;
  tookMs?: number;
  totalResults?: number;
  isSearching?: boolean;
}

export const TopSearchBar: React.FC<TopSearchBarProps> = ({
  value,
  onChange,
  statusFilter = 'ALL',
  onStatusFilterChange,
  onRefresh,
  tookMs,
  totalResults,
  isSearching = false,
}) => {
  const [filterOpen, setFilterOpen] = useState(false);
  const filterRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (filterRef.current && !filterRef.current.contains(e.target as Node)) {
        setFilterOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const statuses: { label: string; value: string }[] = [
    { label: 'All Statuses', value: 'ALL' },
    { label: 'Scheduled', value: 'SCHEDULED' },
    { label: 'Rate Limited', value: 'RATE_LIMITED' },
    { label: 'Sending', value: 'SENDING' },
    { label: 'Sent', value: 'SENT' },
    { label: 'Failed', value: 'FAILED' },
  ];

  return (
    <div className="flex items-center gap-3 w-full">
      <div className="relative flex-1 max-w-xl">
        <div className="flex items-center bg-[#f4f5f6] hover:bg-zinc-200/60 focus-within:bg-white border border-transparent focus-within:border-zinc-300 rounded-full px-3.5 py-1.5 transition-all shadow-2xs">
          <Search className="h-4 w-4 text-zinc-400 shrink-0 mr-2" />
          <input
            type="text"
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder="Search"
            className="w-full bg-transparent text-[13px] text-[#0d0d0d] placeholder:text-zinc-400 focus:outline-none tracking-[-0.01em]"
          />

          {value && (
            <button
              onClick={() => onChange('')}
              className="text-zinc-400 hover:text-zinc-600 p-0.5 rounded-full cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}

          {value && tookMs !== undefined && (
            <span className="ml-2 inline-flex items-center gap-0.5 text-[11px] font-mono text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200 shrink-0">
              <Zap className="h-2.5 w-2.5" />
              <span>{tookMs}ms</span>
            </span>
          )}
        </div>
      </div>

      <div className="relative" ref={filterRef}>
        <button
          onClick={() => setFilterOpen(!filterOpen)}
          title="Filter by status"
          className={`p-2 rounded-full border transition-colors ${
            statusFilter !== 'ALL'
              ? 'border-emerald-300 bg-emerald-50 text-emerald-700'
              : 'border-zinc-200 bg-white text-zinc-500 hover:text-zinc-800 hover:bg-zinc-50'
          }`}
        >
          <Filter className="h-3.5 w-3.5" />
        </button>

        {filterOpen && (
          <div className="absolute right-0 top-full mt-1.5 z-50 bg-white rounded-xl border border-zinc-200 shadow-lg py-1 w-44 text-xs">
            <div className="px-3 py-1.5 border-b border-zinc-100 text-[10px] font-bold text-zinc-400 uppercase">
              Filter by Status
            </div>
            {statuses.map((s) => (
              <button
                key={s.value}
                onClick={() => {
                  if (onStatusFilterChange) onStatusFilterChange(s.value);
                  setFilterOpen(false);
                }}
                className={`w-full text-left px-3 py-1.5 transition-colors flex items-center justify-between ${
                  statusFilter === s.value
                    ? 'font-semibold text-emerald-700 bg-emerald-50'
                    : 'text-zinc-600 hover:bg-zinc-50 hover:text-zinc-900'
                }`}
              >
                <span>{s.label}</span>
                {statusFilter === s.value && <span className="h-1.5 w-1.5 rounded-full bg-emerald-600" />}
              </button>
            ))}
          </div>
        )}
      </div>

      {onRefresh && (
        <button
          onClick={onRefresh}
          title="Refresh emails"
          className="p-2 rounded-full border border-zinc-200 bg-white text-zinc-500 hover:text-zinc-800 hover:bg-zinc-50 transition-colors"
        >
          <RotateCw className="h-3.5 w-3.5" />
        </button>
      )}
    </div>
  );
};
