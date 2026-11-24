'use client';

import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, ChevronDown, ExternalLink, File, Paperclip, RotateCcw } from 'lucide-react';
import { toast } from 'sonner';
import type { EmailDetail, User } from '../../types';
import { getEmailAttachment, retryEmail } from '../../lib/api';
import { AttachmentPreview, getAttachmentPreviewType } from '../attachments/AttachmentPreview';
import { Avatar } from '../ui/avatar';
import { EmailActions } from './EmailActions';
import { StatusBadge } from './StatusBadge';

export interface EmailDetailViewProps {
  email: EmailDetail;
  viewer?: User | null;
  onBack: () => void;
  onRefresh?: () => void;
  onDeleted?: () => void;
}

type Attachment = NonNullable<NonNullable<EmailDetail['campaign']>['attachments']>[number];

const messageDateFormat = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
});

function attachmentQuery(emailId: string, attachmentId: string) {
  return {
    queryKey: ['email-attachment', emailId, attachmentId],
    queryFn: () => getEmailAttachment(emailId, attachmentId),
    staleTime: Infinity,
    retry: false,
  };
}

function formatFileSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 ** 2) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / 1024 ** 2).toFixed(1)} MB`;
}

function AttachmentCard({ attachment, emailId, onOpen }: {
  attachment: Attachment;
  emailId: string;
  onOpen: () => void;
}) {
  const { id, filename, contentType } = attachment;
  const type = getAttachmentPreviewType(filename, contentType);
  const imageType = type?.startsWith('image/') ? type : undefined;
  const { data } = useQuery({ ...attachmentQuery(emailId, id), enabled: Boolean(imageType) });
  const [thumbnail, setThumbnail] = useState<string>();

  useEffect(() => {
    if (!imageType || !data) return;
    const source = URL.createObjectURL(data.slice(0, data.size, imageType));
    setThumbnail(source);
    return () => URL.revokeObjectURL(source);
  }, [data, imageType]);

  return (
    <li className="min-w-0">
      <button
        type="button"
        onClick={onOpen}
        className="group block w-full overflow-hidden rounded-xl bg-slate-50 text-left transition-colors hover:bg-slate-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
      >
        <span className="relative grid aspect-video place-items-center overflow-hidden bg-slate-100 text-slate-400">
          <File aria-hidden="true" className="h-7 w-7" strokeWidth={1.5} />
          {thumbnail && (
            <img
              src={thumbnail}
              alt=""
              onError={() => setThumbnail(undefined)}
              className="absolute inset-0 h-full w-full object-cover"
            />
          )}
        </span>
        <span className="block min-h-[3.25rem] px-2.5 py-2">
          <span className="block truncate text-sm font-medium text-slate-800" title={filename}>{filename}</span>
          {data && <span className="block text-xs text-slate-500">{formatFileSize(data.size)}</span>}
        </span>
      </button>
    </li>
  );
}

export function EmailDetailView({ email, viewer, onBack, onRefresh, onDeleted }: EmailDetailViewProps) {
  const [isRetrying, setIsRetrying] = useState(false);
  const [selectedAttachment, setSelectedAttachment] = useState<Attachment | null>(null);
  const preview = useQuery({
    ...attachmentQuery(email.id, selectedAttachment?.id ?? ''),
    enabled: selectedAttachment !== null,
  });

  const senderEmail = email.sender?.email || email.senderEmail;
  const senderName = email.sender?.displayName || senderEmail?.split('@')[0] || 'Sender';
  const attachments = email.campaign?.attachments ?? [];
  const isViewerRecipient = viewer?.email.toLowerCase() === email.recipient.toLowerCase();
  const messageDate = new Date(email.sentAt ?? email.scheduledAt);

  async function handleRetry() {
    setIsRetrying(true);
    try {
      await retryEmail(email.id);
      toast.success('Email re-queued for delivery');
      onRefresh?.();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Retry failed');
    } finally {
      setIsRetrying(false);
    }
  }

  return (
    <div className="min-h-screen bg-white text-slate-900">
      <header className="mx-auto grid min-h-14 max-w-[68rem] grid-cols-[2rem_minmax(0,1fr)_auto] items-center gap-x-3 px-4 py-2.5 sm:grid-cols-[2.5rem_minmax(0,1fr)_auto] sm:gap-x-4 sm:px-6">
        <button
          type="button"
          onClick={onBack}
          aria-label="Back to emails"
          className="grid h-8 w-8 place-items-center justify-self-center rounded-md text-slate-700 hover:bg-slate-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-emerald-700"
        >
          <ArrowLeft aria-hidden="true" className="h-5 w-5" strokeWidth={1.75} />
        </button>
        <h1 className="min-w-0 break-words text-base font-semibold leading-snug text-slate-900 sm:text-xl">
          {email.subject}
        </h1>

        <div className="flex shrink-0 items-center gap-2.5">
          <EmailActions email={email} onDeleted={onDeleted ?? onBack} />
          {viewer && (
            <div className="hidden border-l border-slate-200 pl-3 sm:block">
              <Avatar src={viewer.avatarUrl} name={viewer.name || viewer.email} className="h-8 w-8 border-0 bg-slate-100 text-slate-700" />
            </div>
          )}
        </div>
      </header>

      <article className="mx-auto grid max-w-[68rem] grid-cols-[2rem_minmax(0,1fr)] gap-x-3 gap-y-6 px-4 pb-12 pt-6 sm:grid-cols-[2.5rem_minmax(0,1fr)] sm:gap-x-4 sm:px-6">
        <div aria-hidden="true" className="grid h-8 w-8 place-items-center rounded-full bg-emerald-600 text-white sm:h-10 sm:w-10">
          {senderName.charAt(0).toUpperCase()}
        </div>
        <div className="flex min-w-0 flex-wrap items-start justify-between gap-x-4 gap-y-2">
          <div className="min-w-0">
            <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
              <span className="font-semibold text-slate-900">{senderName}</span>
              {senderEmail && senderEmail !== senderName && (
                <span className="break-all text-sm text-slate-500">&lt;{senderEmail}&gt;</span>
              )}
            </div>
            <details className="group relative mt-1 w-fit max-w-full text-sm text-slate-500">
              <summary className="flex cursor-pointer list-none items-center gap-1.5 hover:text-slate-900 [&::-webkit-details-marker]:hidden">
                <span className="min-w-0 break-all">to {isViewerRecipient ? 'me' : email.recipient}</span>
                <ChevronDown aria-hidden="true" className="h-3.5 w-3.5 shrink-0 transition-transform group-open:rotate-180" />
              </summary>
              <dl className="absolute left-0 z-10 mt-2 grid w-max max-w-[calc(100vw-5rem)] grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1.5 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm shadow-md">
                {senderEmail && <><dt>From</dt><dd className="break-all text-slate-900">{senderEmail}</dd></>}
                <dt>To</dt><dd className="break-all text-slate-900">{email.recipient}</dd>
              </dl>
            </details>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-sm text-slate-500">
            {email.status !== 'SENT' && (
              <StatusBadge status={email.status} scheduledAt={email.scheduledAt} sentAt={email.sentAt} />
            )}
            <time dateTime={messageDate.toISOString()} className="tabular-nums">{messageDateFormat.format(messageDate)}</time>
          </div>
        </div>

        <div className="col-start-2 min-w-0 max-w-[46.25rem]">
          {email.status === 'FAILED' && (
            <div className="mb-5 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">
              <span>Delivery failed{email.errorMessage ? `: ${email.errorMessage}` : ''}</span>
              <button type="button" onClick={handleRetry} disabled={isRetrying}
                className="inline-flex items-center gap-1.5 rounded-full bg-rose-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-800 disabled:opacity-60">
                <RotateCcw aria-hidden="true" className={`h-3.5 w-3.5 ${isRetrying ? 'animate-spin' : ''}`} />
                Retry
              </button>
            </div>
          )}

          {email.bodyHtml ? (
            <div className="email-message reply-content" dangerouslySetInnerHTML={{ __html: email.bodyHtml }} />
          ) : (
            <div className="email-message reply-content whitespace-pre-wrap">{email.body}</div>
          )}

          {attachments.length > 0 && (
            <ul aria-label="Attachments" className="mt-5 grid grid-cols-[repeat(auto-fill,minmax(min(100%,9.5rem),13.125rem))] gap-4">
              {attachments.map((attachment) => (
                <AttachmentCard
                  key={attachment.id}
                  attachment={attachment}
                  emailId={email.id}
                  onOpen={() => setSelectedAttachment(attachment)}
                />
              ))}
            </ul>
          )}

          {email.previewUrl && (
            <a href={email.previewUrl} target="_blank" rel="noreferrer"
              className="mt-5 inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-emerald-800 hover:underline">
              <Paperclip aria-hidden="true" className="h-3.5 w-3.5" />
              Open Ethereal preview
              <ExternalLink aria-hidden="true" className="h-3 w-3" />
            </a>
          )}
        </div>
      </article>

      {selectedAttachment && (
        <AttachmentPreview
          key={selectedAttachment.id}
          attachment={{ ...selectedAttachment, content: preview.data }}
          loadFailed={preview.isError && !preview.isFetching && !preview.data}
          onRetry={() => { void preview.refetch(); }}
          onClose={() => setSelectedAttachment(null)}
        />
      )}
    </div>
  );
}
