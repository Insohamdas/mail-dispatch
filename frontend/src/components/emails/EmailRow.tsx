'use client';

import React from 'react';
import { EmailItem } from '../../types';
import { StatusBadge } from './StatusBadge';
import { EmailActions } from './EmailActions';

export interface EmailRowProps {
  email: EmailItem;
  onSelect?: (email: EmailItem) => void;
}

export const EmailRow: React.FC<EmailRowProps> = ({ email, onSelect }) => {
  const rawSnippet = email.bodySnippet || email.body || '';
  const cleanSnippet = rawSnippet.replace(/<[^>]*>?/gm, '').trim();

  return (
    <div
      onClick={() => onSelect && onSelect(email)}
      className="flex items-center justify-between py-3 px-4 sm:px-6 border-b border-zinc-100 hover:bg-[#fcfdfd] cursor-pointer transition-colors text-xs select-none"
    >
      <div className="flex items-center gap-3 min-w-0 flex-1 mr-4">
        <span className="font-medium text-[13px] text-[#0d0d0d] tracking-[-0.01em] w-40 shrink-0 truncate">
          To: {email.recipient}
        </span>

        <StatusBadge
          status={email.status}
          scheduledAt={email.scheduledAt}
          sentAt={email.sentAt}
        />

        <div className="flex items-center min-w-0 truncate ml-2">
          <span className="font-medium text-[13px] text-[#0d0d0d] tracking-[-0.01em] shrink-0 truncate max-w-[260px]">
            {email.subject}
          </span>
          {cleanSnippet && (
            <span className="text-xs text-zinc-500 truncate ml-2 font-normal leading-relaxed">
              - {cleanSnippet}
            </span>
          )}
        </div>
      </div>

      <EmailActions email={email} />
    </div>
  );
};
