'use client';

import React, { useState } from 'react';
import { EmailDetail } from '../../types';
import { StatusBadge } from './StatusBadge';
import { ArrowLeft, ExternalLink, Paperclip, RotateCcw } from 'lucide-react';
import { EmailActions } from './EmailActions';
import { getEmailAttachment, retryEmail } from '../../lib/api';
import { AttachmentPreview, type PreviewAttachment } from '../attachments/AttachmentPreview';
import { toast } from 'sonner';

export interface EmailDetailViewProps {
  email: EmailDetail;
  onBack: () => void;
  onRefresh?: () => void;
  onDeleted?: () => void;
}

export const EmailDetailView: React.FC<EmailDetailViewProps> = ({ email, onBack, onRefresh, onDeleted }) => {
  const [isRetrying, setIsRetrying] = useState(false);
  const [previewAttachment, setPreviewAttachment] = useState<PreviewAttachment | null>(null);
  const [openingAttachmentId, setOpeningAttachmentId] = useState<string | null>(null);

  const handleRetry = async () => {
    setIsRetrying(true);
    try {
      await retryEmail(email.id);
      toast.success('Email re-queued for delivery');
      if (onRefresh) onRefresh();
    } catch (err: any) {
      toast.error(err.message || 'Retry failed');
    } finally {
      setIsRetrying(false);
    }
  };

  const senderName = email.sender?.displayName || email.sender?.email?.split('@')[0] || 'Sender';
  const senderEmail = email.sender?.email || 'sender@example.com';
  const initial = senderName.charAt(0).toUpperCase();
  const attachments = email.campaign?.attachments ?? [];

  const openAttachment = async ({ id, filename, contentType }: (typeof attachments)[number]) => {
    setOpeningAttachmentId(id);
    try {
      const content = await getEmailAttachment(email.id, id);
      setPreviewAttachment({ filename, content, contentType });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not open attachment');
    } finally {
      setOpeningAttachmentId(null);
    }
  };

  const formattedDate = email.sentAt
    ? new Date(email.sentAt).toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
      })
    : new Date(email.scheduledAt).toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
      });

  return (
    <div className="bg-white min-h-screen p-6 sm:p-8 flex flex-col max-w-5xl mx-auto w-full">
      <div className="flex items-center justify-between pb-6 border-b border-zinc-100">
        <div className="flex items-center gap-3">
          <button
            onClick={onBack}
            className="p-1.5 -ml-1.5 rounded-full hover:bg-zinc-100 text-zinc-600 transition-colors"
            title="Back to list"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <h1 className="text-sm font-medium text-zinc-900 tracking-[-0.01em] line-clamp-1">
            {email.subject}
          </h1>
        </div>

        <EmailActions email={email} onDeleted={onDeleted ?? onBack} />
      </div>

      <div className="py-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="h-10 w-10 rounded-full bg-[#00a854] text-white font-bold flex items-center justify-center shrink-0 text-sm shadow-sm">
            {initial}
          </div>
          <div>
            <div className="flex items-baseline gap-2">
              <span className="text-[13px] font-medium text-zinc-900">{senderName}</span>
              <span className="text-xs text-zinc-400 font-normal">&lt;{senderEmail}&gt;</span>
            </div>
            <p className="text-xs text-zinc-500 mt-0.5">
              to <span className="font-medium text-zinc-800">{email.recipient}</span>
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <StatusBadge
            status={email.status}
            scheduledAt={email.scheduledAt}
            sentAt={email.sentAt}
          />
          <span className="text-xs text-zinc-400 tabular-nums">{formattedDate}</span>
        </div>
      </div>

      {email.previewUrl && (
        <div className="mb-6 p-3.5 rounded-xl bg-emerald-50 border border-emerald-200/80 flex items-center justify-between">
          <span className="text-xs text-emerald-900 font-medium">
            Ethereal captured this test message.
          </span>
          <a
            href={email.previewUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 px-3 py-1 bg-white hover:bg-emerald-100/60 text-[#00a854] border border-emerald-300 rounded-full text-xs font-semibold shadow-xs transition-colors"
          >
            <span>Open Ethereal preview</span>
            <ExternalLink className="h-3 w-3" />
          </a>
        </div>
      )}

      {email.status === 'FAILED' && (
        <div className="mb-6 p-3.5 rounded-xl bg-rose-50 border border-rose-200 flex items-center justify-between">
          <span className="text-xs text-rose-800 font-medium">
            Delivery failed: {email.errorMessage || 'SMTP connection timeout'}
          </span>
          <button
            onClick={handleRetry}
            disabled={isRetrying}
            className="inline-flex items-center gap-1.5 px-3 py-1 bg-rose-600 hover:bg-rose-700 text-white rounded-full text-xs font-semibold shadow-xs transition-colors"
          >
            <RotateCcw className={`h-3 w-3 ${isRetrying ? 'animate-spin' : ''}`} />
            <span>Retry Now</span>
          </button>
        </div>
      )}

      {email.bodyHtml ? (
        <div
          className="reply-content my-2 rounded-2xl border border-zinc-100 bg-[#fafafa] p-6"
          dangerouslySetInnerHTML={{ __html: email.bodyHtml }}
        />
      ) : (
        <div className="reply-content my-2 whitespace-pre-wrap rounded-2xl border border-zinc-100 bg-[#fafafa] p-6">
          {email.body}
        </div>
      )}

      <div className="my-4 p-3.5 rounded-xl bg-[#f4f5f6] border border-zinc-200/60 text-xs text-zinc-600 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="font-medium text-zinc-800">Delivery Architecture</span>
          <span className="text-zinc-400">•</span>
          <span>Redis token bucket rate limiter & BullMQ delayed queues</span>
        </div>
        <span className="text-[11px] font-mono text-zinc-500">Atomic</span>
      </div>

      {attachments.length > 0 && (
        <div className="mt-6 border-t border-zinc-100 pt-6">
          <p className="mb-3 text-[13px] font-medium text-zinc-900">Attachments ({attachments.length})</p>
          <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-3">
            {attachments.map((attachment) => (
              <li key={attachment.id} className="min-w-0">
                <button
                  type="button"
                  onClick={() => openAttachment(attachment)}
                  disabled={openingAttachmentId !== null}
                  aria-busy={openingAttachmentId === attachment.id}
                  className="flex w-full min-w-0 items-center gap-3 rounded-xl border border-zinc-200 bg-zinc-50/50 p-3 text-left hover:border-emerald-200 hover:bg-emerald-50/50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-emerald-700 disabled:opacity-60"
                >
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-emerald-100 text-emerald-800">
                    <Paperclip aria-hidden="true" className="h-4 w-4" />
                  </span>
                  <span className="truncate text-[13px] font-medium text-zinc-900" title={attachment.filename}>{attachment.filename}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
      {previewAttachment && <AttachmentPreview attachment={previewAttachment} onClose={() => setPreviewAttachment(null)} />}
    </div>
  );
};
