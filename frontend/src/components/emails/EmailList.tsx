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
  page: number;
  totalPages: number;
  totalItems: number;
  onPageChange: (newPage: number) => void;
  emptyTitle?: string;
  emptyDescription?: string;
}

const SKELETON_ITEMS = [
  { subjectWidth: 'w-44 sm:w-56', snippetWidth: 'max-w-[70%]' },
  { subjectWidth: 'w-36 sm:w-48', snippetWidth: 'max-w-[85%]' },
  { subjectWidth: 'w-48 sm:w-60', snippetWidth: 'max-w-[60%]' },
  { subjectWidth: 'w-40 sm:w-52', snippetWidth: 'max-w-[80%]' },
  { subjectWidth: 'w-32 sm:w-44', snippetWidth: 'max-w-[75%]' },
  { subjectWidth: 'w-44 sm:w-56', snippetWidth: 'max-w-[90%]' },
  { subjectWidth: 'w-36 sm:w-48', snippetWidth: 'max-w-[65%]' },
  { subjectWidth: 'w-40 sm:w-52', snippetWidth: 'max-w-[80%]' },
  { subjectWidth: 'w-44 sm:w-56', snippetWidth: 'max-w-[70%]' },
  { subjectWidth: 'w-36 sm:w-48', snippetWidth: 'max-w-[85%]' },
];

export const EmailList: React.FC<EmailListProps> = ({
  emails,
  isLoading,
  onSelect,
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
        {SKELETON_ITEMS.map((item, i) => (
          <div
            key={i}
            className="flex items-center justify-between py-3 px-4 sm:px-6 hover:bg-[#fcfdfd] transition-colors"
          >
            <div className="flex items-center gap-3 min-w-0 flex-1 mr-4">
              <Skeleton className="h-4 w-32 sm:w-40 shrink-0 rounded" />

              <Skeleton className="h-5 w-20 sm:w-24 shrink-0 rounded-full" />

              <div className="flex items-center gap-2 min-w-0 flex-1 ml-2">
                <Skeleton className={`h-4 ${item.subjectWidth} shrink-0 rounded`} />
                <div className={`hidden md:block flex-1 min-w-0 ${item.snippetWidth}`}>
                  <Skeleton className="h-4 w-full rounded" />
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <Skeleton className="h-4 w-4 mx-1.5 rounded" />
              <Skeleton className="h-4 w-4 mx-1.5 rounded" />
              <Skeleton className="h-4 w-4 mx-1.5 rounded" />
            </div>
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
          />
        ))}
      </div>

      {totalPages > 1 && (
        <div className="flex items-center justify-between px-4 sm:px-6 py-3 border-t border-zinc-100 text-xs text-zinc-500 bg-white sticky bottom-0">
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
