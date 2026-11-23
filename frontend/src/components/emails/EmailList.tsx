'use client';

import React from 'react';
import { Email } from '../../types';
import { EmailRow } from './EmailRow';
import { Skeleton } from '../ui/skeleton';
import { Inbox } from 'lucide-react';

export interface EmailListProps {
  emails?: Email[];
  isLoading?: boolean;
  onRefresh?: () => void;
  emptyTitle?: string;
}

export const EmailList: React.FC<EmailListProps> = ({
  emails = [],
  isLoading = false,
  onRefresh,
  emptyTitle = 'No emails found',
}) => {
  if (isLoading) {
    return (
      <div className="space-y-2 p-4">
        {[1, 2, 3, 4, 5].map((i) => (
          <Skeleton key={i} className="h-12 w-full rounded-xl" />
        ))}
      </div>
    );
  }

  if (emails.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center p-12 text-center">
        <div className="h-12 w-12 rounded-2xl bg-gray-800/80 flex items-center justify-center text-gray-500 mb-3">
          <Inbox className="h-6 w-6" />
        </div>
        <h3 className="text-sm font-semibold text-gray-300">{emptyTitle}</h3>
        <p className="text-xs text-gray-500 mt-1 max-w-sm">
          No dispatches match the current filter. Launch a new campaign to populate this view.
        </p>
      </div>
    );
  }

  return (
    <div className="w-full overflow-x-auto">
      <table className="w-full text-left border-collapse">
        <thead>
          <tr className="border-b border-gray-800 text-[11px] font-bold text-gray-400 uppercase tracking-wider bg-gray-900/40">
            <th className="py-3 px-4">Recipient & Subject</th>
            <th className="py-3 px-4">Sender</th>
            <th className="py-3 px-4">Status</th>
            <th className="py-3 px-4">Timestamp</th>
            <th className="py-3 px-4 text-right">Actions</th>
          </tr>
        </thead>
        <tbody>
          {emails.map((email) => (
            <EmailRow key={email.id} email={email} onRefresh={onRefresh} />
          ))}
        </tbody>
      </table>
    </div>
  );
};

