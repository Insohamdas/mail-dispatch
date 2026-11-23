'use client';

import React, { useState } from 'react';
import { Email } from '../../types';
import { StatusBadge } from './StatusBadge';
import { ExternalLink, RotateCcw, Mail } from 'lucide-react';
import { fetchApi } from '../../lib/api';

export interface EmailRowProps {
  email: Email;
  onRefresh?: () => void;
}

export const EmailRow: React.FC<EmailRowProps> = ({ email, onRefresh }) => {
  const [isRetrying, setIsRetrying] = useState(false);

  const handleRetry = async () => {
    setIsRetrying(true);
    try {
      await fetchApi(`/api/emails/${email.id}/retry`, { method: 'POST' });
      if (onRefresh) onRefresh();
    } catch (err: any) {
      alert(`Retry failed: ${err.message}`);
    } finally {
      setIsRetrying(false);
    }
  };

  const displayTime = email.sentAt
    ? `Sent: ${new Date(email.sentAt).toLocaleTimeString()}`
    : `Due: ${new Date(email.scheduledAt).toLocaleTimeString()}`;

  return (
    <tr className="border-b border-gray-800/80 hover:bg-gray-800/30 transition-colors text-xs text-gray-300">
      <td className="py-3 px-4">
        <div className="font-semibold text-gray-100 flex items-center space-x-1.5">
          <Mail className="h-3.5 w-3.5 text-gray-400" />
          <span>{email.recipient}</span>
        </div>
        <div className="text-[11px] text-gray-500 truncate max-w-xs">{email.subject}</div>
      </td>

      <td className="py-3 px-4">
        <span className="text-gray-400 font-mono text-[11px]">
          {email.sender?.displayName || email.senderId.slice(0, 10)}
        </span>
      </td>

      <td className="py-3 px-4 whitespace-nowrap">
        <StatusBadge status={email.status} />
        {email.errorMessage && (
          <p className="text-[10px] text-rose-400 truncate max-w-xs mt-0.5">
            {email.errorMessage}
          </p>
        )}
      </td>

      <td className="py-3 px-4 text-gray-400 font-mono text-[11px] whitespace-nowrap">
        {displayTime}
      </td>

      <td className="py-3 px-4 text-right whitespace-nowrap">
        <div className="flex items-center justify-end space-x-2">
          {email.previewUrl && (
            <a
              href={email.previewUrl}
              target="_blank"
              rel="noreferrer"
              title="Open Ethereal Email Preview"
              className="inline-flex items-center space-x-1 px-2 py-1 rounded bg-blue-600/15 hover:bg-blue-600/25 border border-blue-500/30 text-blue-400 hover:text-blue-300 text-[11px] font-semibold transition-colors"
            >
              <span>Preview</span>
              <ExternalLink className="h-3 w-3" />
            </a>
          )}

          {email.status === 'FAILED' && (
            <button
              onClick={handleRetry}
              disabled={isRetrying}
              className="inline-flex items-center space-x-1 px-2 py-1 rounded bg-rose-600/20 hover:bg-rose-600/30 border border-rose-500/30 text-rose-400 text-[11px] font-semibold transition-colors"
            >
              <RotateCcw className={`h-3 w-3 ${isRetrying ? 'animate-spin' : ''}`} />
              <span>Retry</span>
            </button>
          )}
        </div>
      </td>
    </tr>
  );
};

