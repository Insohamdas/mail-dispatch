'use client';

import React from 'react';
import { EmailItem } from '../../types';
import { EmailRow } from './EmailRow';
import { EmptyState } from '../ui/EmptyState';
import { Skeleton } from '../ui/skeleton';
import { ChevronLeft, ChevronRight } from 'lucide-react';

export interface EmailListProps {
  emails: EmailItem[];
  isLoading: boolean;
  onSelect: (email: EmailItem) => void;
  onRefresh?: () => void;
  page: number;
  totalPages: number;
  totalItems: number;
  onPageChange: (newPage: number) => void;
  emptyTitle?: string;
  emptyDescription?: string;
}

export const EmailList: React.FC<EmailListProps> = ({
  emails,
  isLoading,
  onSelect,
  onRefresh,
  page,
  totalPages,
  totalItems,
  onPageChange,
  emptyTitle = 'No emails found',
  emptyDescription = 'There are no emails matching your filter or query.',
}) => {
  if (isLoading) {
    return (
      <div className="divide-y divide-zinc-100">
        {[1, 2, 3, 4, 5, 6].map((i) => (
          <div key={i} className="py-3.5 px-4 flex items-center justify-between">
            <div className="flex items-center gap-3 flex-1">
              <Skeleton className="h-4 w-32 rounded" />
              <Skeleton className="h-5 w-28 rounded-full" />
              <Skeleton className="h-4 w-64 rounded" />
            </div>
            <Skeleton className="h-4 w-4 rounded" />
          </div>
        ))}
      </div>
    );
  }

  if (emails.length === 0) {
    return (
      <div className="py-16">
        <EmptyState title={emptyTitle} description={emptyDescription} />
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full justify-between">
      <div className="divide-y divide-zinc-100 overflow-y-auto">
        {emails.map((email) => (
          <EmailRow
            key={email.id}
            email={email}
            onSelect={onSelect}
            onRefresh={onRefresh}
          />
        ))}
      </div>

      {totalPages > 1 && (
        <div className="flex items-center justify-between px-4 py-3 border-t border-zinc-100 text-xs text-zinc-500 bg-white sticky bottom-0">
          <span>
            Showing <span className="font-semibold text-zinc-800">{(page - 1) * 20 + 1}</span> to{' '}
            <span className="font-semibold text-zinc-800">
              {Math.min(page * 20, totalItems)}
            </span>{' '}
            of <span className="font-semibold text-zinc-800">{totalItems}</span>
          </span>

          <div className="flex items-center gap-1.5">
            <button
              onClick={() => onPageChange(page - 1)}
              disabled={page <= 1}
              className="p-1 rounded-lg border border-zinc-200 text-zinc-600 hover:bg-zinc-50 disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
            </button>
            <span className="px-2 font-medium text-zinc-700">
              Page {page} of {totalPages}
            </span>
            <button
              onClick={() => onPageChange(page + 1)}
              disabled={page >= totalPages}
              className="p-1 rounded-lg border border-zinc-200 text-zinc-600 hover:bg-zinc-50 disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
