'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Paperclip, Clock, ChevronDown, Sparkles } from 'lucide-react';
import { RecipientChips } from './RecipientChips';
import { SendLaterPopover } from './SendLaterPopover';
import { useSenders, useScheduleEmails } from '../../hooks/useDashboardData';
import { ParsedRecipient } from '../../types';
import { toast } from 'sonner';

export interface ComposeViewProps {
  onBack?: () => void;
  onScheduledSuccess?: () => void;
}

export const ComposeView: React.FC<ComposeViewProps> = ({ onBack, onScheduledSuccess }) => {
  const router = useRouter();
  const { data: sendersData } = useSenders();
  const scheduleMutation = useScheduleEmails();

  const senders = sendersData?.senders || [];

  const [selectedSenderId, setSelectedSenderId] = useState<string>('');
  const [recipients, setRecipients] = useState<ParsedRecipient[]>([]);
  const [subject, setSubject] = useState('');
  const [bodyTemplate, setBodyTemplate] = useState('');
  const [delayBetweenSec, setDelayBetweenSec] = useState<number>(2);
  const [hourlyLimit, setHourlyLimit] = useState<number>(50);
  const [scheduledTime, setScheduledTime] = useState<Date>(new Date());
  const [isScheduledLater, setIsScheduledLater] = useState(false);
  const [popoverOpen, setPopoverOpen] = useState(false);
  const [senderDropdownOpen, setSenderDropdownOpen] = useState(false);
  const [detectedVars, setDetectedVars] = useState<string[]>(['firstName', 'company']);

  useEffect(() => {
    if (senders.length > 0 && !selectedSenderId) {
      setSelectedSenderId(senders[0].id);
    }
  }, [senders, selectedSenderId]);

  const activeSender = senders.find((s) => s.id === selectedSenderId) || senders[0];

  const handleSend = async (immediate = false) => {
    if (recipients.length === 0) {
      toast.error('Please add at least one recipient.');
      return;
    }
    if (!subject.trim()) {
      toast.error('Subject is required.');
      return;
    }
    if (!bodyTemplate.trim()) {
      toast.error('Email body is required.');
      return;
    }

    const startTime = immediate || !isScheduledLater
      ? new Date().toISOString()
      : scheduledTime.toISOString();

    try {
      const res = await scheduleMutation.mutateAsync({
        subject,
        bodyTemplate,
        recipients,
        startTime,
        delayBetweenMs: Math.max(0, delayBetweenSec * 1000),
        hourlyLimit: Math.max(1, hourlyLimit),
      });

      toast.success(
        `Successfully scheduled ${res.totalScheduled} email(s) across active senders!`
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
    }
  };

  const insertVariable = (varName: string) => {
    const token = `{{${varName}}}`;
    setBodyTemplate((prev) => prev + ` ${token} `);
  };

  return (
    <div className="bg-white min-h-screen p-6 sm:p-8 flex flex-col max-w-5xl mx-auto w-full">
      <div className="flex items-center justify-between pb-6 border-b border-zinc-100 relative">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack ? onBack : () => router.back()}
            className="p-1.5 -ml-1.5 rounded-full hover:bg-zinc-100 text-zinc-600 transition-colors"
            title="Back to dashboard"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
          <h1 className="text-xl sm:text-2xl font-bold text-zinc-900 tracking-tight">
            Compose New Email
          </h1>
        </div>

        <div className="flex items-center gap-3 relative">
          <button
            type="button"
            title="Attach file"
            className="p-2 rounded-full hover:bg-zinc-100 text-zinc-500 relative transition-colors"
          >
            <Paperclip className="h-4 w-4" />
            <span className="absolute top-1 right-1 h-3.5 w-3.5 rounded-full bg-emerald-100 text-emerald-800 text-[9px] font-bold flex items-center justify-center">
              1
            </span>
          </button>

          <button
            type="button"
            onClick={() => setPopoverOpen(!popoverOpen)}
            title="Schedule release time"
            className={`p-2 rounded-full transition-colors ${
              isScheduledLater
                ? 'bg-amber-50 text-amber-600 border border-amber-200'
                : 'hover:bg-zinc-100 text-zinc-500'
            }`}
          >
            <Clock className="h-4 w-4" />
          </button>

          {isScheduledLater ? (
            <button
              type="button"
              disabled={scheduleMutation.isPending}
              onClick={() => handleSend(false)}
              className="border-[1.5px] border-[#00a854] text-[#00a854] hover:bg-[#00a854]/5 active:bg-[#00a854]/10 rounded-full px-5 py-1.5 text-xs font-semibold transition-all shadow-sm disabled:opacity-50"
            >
              {scheduleMutation.isPending ? 'Scheduling...' : 'Send Later'}
            </button>
          ) : (
            <button
              type="button"
              disabled={scheduleMutation.isPending}
              onClick={() => handleSend(true)}
              className="border-[1.5px] border-[#00a854] text-[#00a854] hover:bg-[#00a854]/5 active:bg-[#00a854]/10 rounded-full px-5 py-1.5 text-xs font-semibold transition-all shadow-sm disabled:opacity-50"
            >
              {scheduleMutation.isPending ? 'Sending...' : 'Send Later'}
            </button>
          )}

          <SendLaterPopover
            isOpen={popoverOpen}
            onClose={() => setPopoverOpen(false)}
            scheduledTime={scheduledTime}
            onChange={(d) => {
              setScheduledTime(d);
              setIsScheduledLater(true);
            }}
            onSendNow={() => {
              setIsScheduledLater(false);
            }}
          />
        </div>
      </div>

      <div className="py-6 space-y-4">
        <div className="flex items-center text-xs">
          <span className="text-zinc-500 w-16 shrink-0 font-medium">From</span>
          <div className="relative">
            <button
              type="button"
              onClick={() => setSenderDropdownOpen(!senderDropdownOpen)}
              className="bg-[#f4f5f6] hover:bg-zinc-200/70 border border-zinc-200/60 rounded-xl px-3 py-1.5 text-xs font-medium text-zinc-800 inline-flex items-center gap-2 transition-colors"
            >
              <span>{activeSender?.email || 'oliver.brown@domain.io'}</span>
              <ChevronDown className="h-3.5 w-3.5 text-zinc-400" />
            </button>

            {senderDropdownOpen && senders.length > 0 && (
              <div className="absolute left-0 top-full mt-1.5 z-40 bg-white rounded-xl border border-zinc-200 shadow-lg py-1 w-64 text-xs">
                <div className="px-3 py-1.5 border-b border-zinc-100 text-[10px] font-bold text-zinc-400 uppercase">
                  Select Active Sender
                </div>
                {senders.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => {
                      setSelectedSenderId(s.id);
                      setSenderDropdownOpen(false);
                    }}
                    className={`w-full text-left px-3 py-2 transition-colors flex flex-col ${
                      selectedSenderId === s.id
                        ? 'bg-emerald-50 text-emerald-900 font-semibold'
                        : 'text-zinc-700 hover:bg-zinc-50'
                    }`}
                  >
                    <span>{s.displayName || s.email}</span>
                    <span className="text-[10px] text-zinc-400">{s.email}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="flex items-start text-xs pt-1">
          <span className="text-zinc-500 w-16 shrink-0 font-medium pt-1.5">To</span>
          <RecipientChips
            recipients={recipients}
            onChange={setRecipients}
            onVariablesDetected={setDetectedVars}
          />
        </div>

        <div className="flex items-center text-xs border-b border-zinc-100 pb-3">
          <span className="text-zinc-500 w-16 shrink-0 font-medium">Subject</span>
          <input
            type="text"
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            placeholder="Subject"
            className="w-full text-xs text-zinc-800 placeholder:text-zinc-400 focus:outline-none bg-transparent"
          />
        </div>

        <div className="flex flex-wrap items-center gap-6 text-xs text-zinc-700 py-2">
          <div className="flex items-center gap-2.5">
            <span className="font-medium text-zinc-600">Delay between 2 emails</span>
            <input
              type="number"
              min={0}
              max={3600}
              value={delayBetweenSec}
              onChange={(e) => setDelayBetweenSec(Number(e.target.value))}
              placeholder="00"
              className="w-14 h-8 rounded-lg border border-zinc-200 text-center text-xs text-zinc-800 font-mono focus:outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500/20"
            />
            <span className="text-zinc-400 text-[11px]">sec</span>
          </div>

          <div className="flex items-center gap-2.5">
            <span className="font-medium text-zinc-600">Hourly Limit</span>
            <input
              type="number"
              min={1}
              max={5000}
              value={hourlyLimit}
              onChange={(e) => setHourlyLimit(Number(e.target.value))}
              placeholder="00"
              className="w-14 h-8 rounded-lg border border-zinc-200 text-center text-xs text-zinc-800 font-mono focus:outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500/20"
            />
            <span className="text-zinc-400 text-[11px]">/ hr</span>
          </div>
        </div>

        {detectedVars.length > 0 && (
          <div className="flex items-center gap-1.5 flex-wrap text-[11px] pt-1">
            <span className="text-zinc-400 font-medium">Insert Variables:</span>
            {detectedVars.map((v) => (
              <button
                key={v}
                type="button"
                onClick={() => insertVariable(v)}
                className="bg-emerald-50 text-[#00a854] hover:bg-emerald-100 border border-emerald-200 px-2 py-0.5 rounded-md font-mono text-[10px] transition-colors"
              >
                {`{{${v}}}`}
              </button>
            ))}
          </div>
        )}

        <div className="bg-[#f9fafb] rounded-2xl p-4 min-h-[360px] flex flex-col relative border border-zinc-100 shadow-2xs">
          <div className="bg-white rounded-full shadow-xs border border-zinc-200/80 px-4 py-1.5 flex items-center gap-3 text-zinc-500 text-xs mb-3 w-fit select-none">
            <button type="button" className="hover:text-zinc-800 transition-colors">↶</button>
            <button type="button" className="hover:text-zinc-800 transition-colors">↷</button>
            <div className="h-3 w-px bg-zinc-200" />
            <button type="button" className="hover:text-zinc-800 font-bold transition-colors">T<span className="text-[9px]">T</span> ↕</button>
            <div className="h-3 w-px bg-zinc-200" />
            <button type="button" className="hover:text-zinc-800 font-bold transition-colors">B</button>
            <button type="button" className="hover:text-zinc-800 italic transition-colors">I</button>
            <button type="button" className="hover:text-zinc-800 underline transition-colors">U</button>
            <div className="h-3 w-px bg-zinc-200" />
            <button type="button" className="hover:text-zinc-800 transition-colors">≡ ↕</button>
            <div className="h-3 w-px bg-zinc-200" />
            <button type="button" className="hover:text-zinc-800 transition-colors">½=</button>
            <button type="button" className="hover:text-zinc-800 transition-colors">:-</button>
            <button type="button" className="hover:text-zinc-800 transition-colors">&gt;|</button>
            <button type="button" className="hover:text-zinc-800 transition-colors">|&lt;</button>
            <button type="button" className="hover:text-zinc-800 transition-colors">“</button>
            <button type="button" className="hover:text-zinc-800 transition-colors">⚑</button>
            <button type="button" className="hover:text-zinc-800 line-through transition-colors">S</button>
          </div>

          <textarea
            value={bodyTemplate}
            onChange={(e) => setBodyTemplate(e.target.value)}
            placeholder="Type Your Reply..."
            className="w-full flex-1 bg-transparent resize-none focus:outline-none text-xs text-zinc-800 leading-relaxed min-h-[260px] font-sans"
          />
        </div>
      </div>
    </div>
  );
};
