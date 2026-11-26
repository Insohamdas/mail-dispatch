'use client';

import React, { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Check, ChevronDown, Clock3, Paperclip, X } from 'lucide-react';
import { RecipientChips } from './RecipientChips';
import { formatScheduleTime } from '../../lib/utils';
import { SendLaterPopover } from './SendLaterPopover';
import { ReplyEditor, type ReplyBody } from './ReplyEditor';
import { AttachmentPreview } from '../attachments/AttachmentPreview';
import { useSenders, useScheduleEmails } from '../../hooks/useDashboardData';
import { ParsedRecipient, SchedulePayload } from '../../types';
import { toast } from 'sonner';

export interface ComposeViewProps {
  onBack?: () => void;
  onScheduledSuccess?: () => void;
}

const sendButtonClass = 'rounded-full border-[1.5px] border-[#00a854] bg-transparent px-5 py-1.5 text-xs font-semibold text-emerald-800 transition-colors hover:bg-emerald-50 active:bg-emerald-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 disabled:opacity-50';
const numberInputClass = 'h-8 w-16 rounded-lg border border-zinc-200 bg-zinc-50/70 text-center text-[13px] tabular-nums text-zinc-800 placeholder:text-zinc-500 transition-colors hover:border-zinc-300 focus:border-emerald-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-100';
const digitsOnly = /^\d*$/;

function readAttachment(file: File) {
  return new Promise<NonNullable<SchedulePayload['attachments']>[number]>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result);
      resolve({
        filename: file.name,
        content: dataUrl.slice(dataUrl.indexOf(',') + 1),
        contentType: file.type || undefined,
      });
    };
    reader.onerror = () => reject(new Error(`Could not read ${file.name}.`));
    reader.readAsDataURL(file);
  });
}

export const ComposeView: React.FC<ComposeViewProps> = ({ onBack, onScheduledSuccess }) => {
  const router = useRouter();
  const { data: sendersData } = useSenders();
  const scheduleMutation = useScheduleEmails();

  const senders = sendersData?.senders || [];

  const [selectedSenderId, setSelectedSenderId] = useState<string>('');
  const [recipients, setRecipients] = useState<ParsedRecipient[]>([]);
  const [subject, setSubject] = useState('');
  const [replyBody, setReplyBody] = useState<ReplyBody>({ text: '', html: '' });
  const [attachments, setAttachments] = useState<File[]>([]);
  const [previewFile, setPreviewFile] = useState<File | null>(null);
  const [isPreparingAttachments, setIsPreparingAttachments] = useState(false);
  const [delayBetweenSec, setDelayBetweenSec] = useState('2');
  const [hourlyLimit, setHourlyLimit] = useState('50');
  const [scheduledTime, setScheduledTime] = useState<Date>(new Date());
  const [isScheduledLater, setIsScheduledLater] = useState(false);
  const [popoverOpen, setPopoverOpen] = useState(false);
  const [senderDropdownOpen, setSenderDropdownOpen] = useState(false);
  const attachmentInputRef = useRef<HTMLInputElement>(null);
  const isSending = isPreparingAttachments || scheduleMutation.isPending;

  useEffect(() => {
    if (senders.length > 0 && !selectedSenderId) {
      setSelectedSenderId(senders[0].id);
    }
  }, [senders, selectedSenderId]);

  const activeSender = senders.find((s) => s.id === selectedSenderId) || senders[0];

  const handleAttachmentsChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files ?? []);
    event.target.value = '';
    if (files.length === 0) return;

    const nextAttachments = [...attachments, ...files];
    if (nextAttachments.length > 10) {
      toast.error('Attach up to 10 files.');
      return;
    }
    if (nextAttachments.reduce((total, file) => total + file.size, 0) > 5 * 1024 * 1024) {
      toast.error('Attachments must total 5 MB or less.');
      return;
    }
    setAttachments(nextAttachments);
  };

  const handleSend = async (immediate = false) => {
    if (!activeSender) {
      toast.error('Select an active sender before scheduling.');
      return;
    }
    if (recipients.length === 0) {
      toast.error('Please add at least one recipient.');
      return;
    }
    if (!subject.trim()) {
      toast.error('Subject is required.');
      return;
    }
    if (!replyBody.text.trim()) {
      toast.error('Email body is required.');
      return;
    }

    if (!immediate && isScheduledLater && scheduledTime.getTime() <= Date.now()) {
      toast.error('Choose a future date and time.');
      return;
    }

    const startTime = immediate || !isScheduledLater
      ? new Date().toISOString()
      : scheduledTime.toISOString();

    try {
      setIsPreparingAttachments(attachments.length > 0);
      const encodedAttachments = attachments.length
        ? await Promise.all(attachments.map(readAttachment))
        : undefined;
      const res = await scheduleMutation.mutateAsync({
        subject,
        bodyTemplate: replyBody.text,
        bodyHtmlTemplate: replyBody.html,
        recipients,
        senderId: activeSender.id,
        startTime,
        delayBetweenMs: Number(delayBetweenSec) * 1000,
        hourlyLimit: Math.max(1, Number(hourlyLimit)),
        attachments: encodedAttachments,
      });

      toast.success(
        `Successfully scheduled ${res.totalScheduled} email(s).`
      );

      if (onScheduledSuccess) {
        onScheduledSuccess();
      } else if (onBack) {
        onBack();
      } else {
        router.push('/dashboard');
      }
    } catch (err: any) {
      toast.error(err.message || 'Failed to schedule campaign');
    } finally {
      setIsPreparingAttachments(false);
    }
  };

  return (
    <div className="bg-white min-h-screen p-6 sm:p-8 flex flex-col max-w-5xl mx-auto w-full">
      <div className="flex items-center justify-between pb-6 border-b border-zinc-200/80 relative">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack ? onBack : () => router.back()}
            className="p-1.5 -ml-1.5 rounded-full text-zinc-600 transition-colors hover:bg-zinc-100 hover:text-zinc-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-emerald-700"
            title="Back to dashboard"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <h1 className="text-sm font-semibold text-zinc-950 tracking-[-0.02em]">
            Compose New Email
          </h1>
        </div>

        <div className="flex items-center gap-3 relative">
          <button
            type="button"
            title="Attach file"
            onClick={() => attachmentInputRef.current?.click()}
            disabled={isSending}
            className="rounded-full p-2 text-zinc-600 transition-colors hover:bg-zinc-100 hover:text-zinc-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-emerald-700 disabled:opacity-50"
          >
            <Paperclip className="h-4 w-4" />
          </button>
          <input
            ref={attachmentInputRef}
            type="file"
            multiple
            hidden
            onChange={handleAttachmentsChange}
          />

          <button
            type="button"
            onMouseDown={(event) => event.stopPropagation()}
            onClick={() => setPopoverOpen((open) => !open)}
            title="Schedule release time"
            aria-expanded={popoverOpen}
            className={`p-2 rounded-full transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-emerald-700 ${
              isScheduledLater
                ? 'bg-emerald-50 text-emerald-800 ring-1 ring-inset ring-emerald-200'
                : 'text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900'
            }`}
          >
            <Clock3 className="h-4 w-4" />
          </button>

          {isScheduledLater ? (
            <button
              type="button"
              disabled={isSending}
              onClick={() => handleSend(false)}
              className={sendButtonClass}
            >
              {isSending ? 'Scheduling...' : 'Send Later'}
            </button>
          ) : (
            <button
              type="button"
              disabled={isSending}
              onClick={() => handleSend(true)}
              className={sendButtonClass}
            >
              {isSending ? 'Sending...' : 'Send'}
            </button>
          )}

          {popoverOpen && (
            <SendLaterPopover
              scheduledTime={isScheduledLater ? scheduledTime : undefined}
              onClose={() => setPopoverOpen(false)}
              onChange={(d) => {
                setScheduledTime(d);
                setIsScheduledLater(true);
              }}
              onSendNow={() => {
                setIsScheduledLater(false);
              }}
            />
          )}
        </div>
      </div>

      {isScheduledLater && (
        <p className="mt-3 text-sm text-zinc-600">Scheduled start: {formatScheduleTime(scheduledTime)}</p>
      )}
      <div className="py-6 space-y-4">
        <div className="flex items-center text-[13px] py-1">
          <span className="text-zinc-900 w-24 shrink-0 font-medium">From</span>
          <div className="relative min-w-0">
            <button
              type="button"
              onClick={() => setSenderDropdownOpen(!senderDropdownOpen)}
              aria-expanded={senderDropdownOpen}
              className="inline-flex max-w-full items-center gap-2 rounded-lg bg-zinc-50 px-3.5 py-1.5 text-[13px] font-medium text-zinc-800 ring-1 ring-inset ring-zinc-200 transition-colors hover:bg-zinc-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 aria-expanded:bg-white aria-expanded:ring-emerald-500/70"
            >
              <span className="truncate tracking-normal" title={activeSender?.email}>{activeSender?.email || 'Select sender...'}</span>
              <ChevronDown aria-hidden="true" className={`h-4 w-4 shrink-0 text-zinc-500 transition-transform ${senderDropdownOpen ? 'rotate-180' : ''}`} />
            </button>

            {senderDropdownOpen && senders.length > 0 && (
              <div className="absolute left-0 top-full z-40 mt-2 w-72 max-w-[calc(100vw-9rem)] overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-lg">
                <div className="border-b border-zinc-100 px-3.5 py-2.5 text-xs font-medium leading-4 text-zinc-600">
                  Select active sender
                </div>
                <div className="max-h-64 space-y-0.5 overflow-y-auto p-1.5">
                  {senders.map((sender) => {
                    const isSelected = activeSender?.id === sender.id;

                    return (
                      <button
                        key={sender.id}
                        type="button"
                        aria-pressed={isSelected}
                        onClick={() => {
                          setSelectedSenderId(sender.id);
                          setSenderDropdownOpen(false);
                        }}
                        className={`flex min-h-11 w-full items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-left transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-emerald-700 ${
                          isSelected ? 'bg-emerald-50 text-emerald-900' : 'text-zinc-900 hover:bg-zinc-50'
                        }`}
                      >
                        <span className="min-w-0">
                          <span className="block truncate text-[13px] font-semibold leading-5" title={sender.displayName || sender.email}>
                            {sender.displayName || sender.email}
                          </span>
                          {sender.displayName && sender.displayName !== sender.email && (
                            <span className="block truncate text-xs font-normal leading-4 tracking-normal text-zinc-600" title={sender.email}>
                              {sender.email}
                            </span>
                          )}
                        </span>
                        {isSelected && <Check aria-hidden="true" className="h-4 w-4 shrink-0 text-emerald-700" />}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="flex items-center text-[13px] border-b border-zinc-200 pb-3 pt-1 transition-colors focus-within:border-emerald-600">
          <span className="text-zinc-900 w-24 shrink-0 font-medium">To</span>
          <RecipientChips
            recipients={recipients}
            onChange={setRecipients}
          />
        </div>

        <div className="flex items-center text-[13px] border-b border-zinc-200 pb-3 pt-1 transition-colors focus-within:border-emerald-600">
          <span className="text-zinc-900 w-24 shrink-0 font-medium">Subject</span>
          <input
            type="text"
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            placeholder="Subject"
            className="w-full text-[13px] text-zinc-900 placeholder:text-zinc-500 focus:outline-none bg-transparent"
          />
        </div>

        <div className="flex flex-wrap items-center gap-x-3 gap-y-3 py-3 text-[13px] text-zinc-900 sm:gap-x-4">
          <label className="flex items-center gap-3">
            <span className="font-medium text-zinc-900">Delay between 2 emails</span>
            <input
              type="text"
              inputMode="numeric"
              value={delayBetweenSec}
              onChange={(e) => {
                if (digitsOnly.test(e.target.value)) setDelayBetweenSec(e.target.value);
              }}
              placeholder="00"
              className={numberInputClass}
            />
          </label>

          <span aria-hidden="true" className="hidden h-5 w-px shrink-0 bg-zinc-200 sm:block" />

          <label className="flex items-center gap-3">
            <span className="font-medium text-zinc-900">Hourly Limit</span>
            <input
              type="text"
              inputMode="numeric"
              value={hourlyLimit}
              onChange={(e) => {
                if (digitsOnly.test(e.target.value)) setHourlyLimit(e.target.value);
              }}
              placeholder="00"
              className={numberInputClass}
            />
          </label>
        </div>

        <div
          onClick={(event) => {
            if (event.target === event.currentTarget) {
              event.currentTarget.querySelector<HTMLElement>('[contenteditable="true"]')?.focus();
            }
          }}
          className="mt-1 flex min-h-[460px] cursor-text flex-col rounded-2xl bg-gradient-to-b from-zinc-50 to-[#f6f7f8] p-6 ring-1 ring-inset ring-zinc-200/80 transition-shadow focus-within:ring-emerald-600/60"
        >
          <ReplyEditor onChange={setReplyBody} />

          {attachments.length > 0 && (
            <ul aria-label="Attachments" className="mb-4 flex flex-wrap gap-2" onClick={(event) => event.stopPropagation()}>
              {attachments.map((file, index) => (
                <li key={index} className="flex max-w-full items-center gap-1.5 rounded-full border border-zinc-200 bg-white px-2.5 py-1 text-xs text-zinc-700">
                  <Paperclip aria-hidden="true" className="h-3.5 w-3.5 shrink-0 text-zinc-500" />
                  <button
                    type="button"
                    title={file.name}
                    onClick={() => setPreviewFile(file)}
                    className="truncate text-left hover:text-emerald-800 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-emerald-700"
                  >
                    {file.name}
                  </button>
                  <button
                    type="button"
                    aria-label={`Remove ${file.name}`}
                    disabled={isSending}
                    onClick={() => setAttachments((files) => files.filter((_, fileIndex) => fileIndex !== index))}
                    className="shrink-0 rounded-full p-0.5 hover:bg-zinc-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-emerald-700 disabled:opacity-50"
                  >
                    <X aria-hidden="true" className="h-3.5 w-3.5" />
                  </button>
                </li>
              ))}
            </ul>
          )}

        </div>
      </div>
      {previewFile && (
        <AttachmentPreview
          attachment={{ filename: previewFile.name, content: previewFile, contentType: previewFile.type }}
          onClose={() => setPreviewFile(null)}
        />
      )}
    </div>
  );
};
