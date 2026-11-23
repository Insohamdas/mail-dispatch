'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Sidebar } from '../../components/layout/Sidebar';
import { RecipientChips } from '../../components/compose/RecipientChips';
import { SmartTextarea } from '../../components/compose/SmartTextarea';
import { SendLaterPopover } from '../../components/compose/SendLaterPopover';
import { VoiceComposeBtn } from '../../components/compose/VoiceComposeBtn';
import { ParsedLead } from '../../lib/csvParser';
import { fetchApi } from '../../lib/api';
import { Button } from '../../components/ui/button';
import { Send, ArrowLeft, Sliders } from 'lucide-react';

export default function ComposePage() {
  const router = useRouter();
  const [subject, setSubject] = useState('');
  const [bodyTemplate, setBodyTemplate] = useState('');
  const [leads, setLeads] = useState<ParsedLead[]>([]);
  const [detectedVars, setDetectedVars] = useState<string[]>(['firstName', 'company']);
  const [scheduledTime, setScheduledTime] = useState<Date>(new Date());
  const [delayBetweenMs, setDelayBetweenMs] = useState(2000);
  const [hourlyLimit, setHourlyLimit] = useState(50);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (leads.length === 0) {
      alert('Please provide at least one recipient.');
      return;
    }
    if (!subject.trim()) {
      alert('Subject is required.');
      return;
    }
    if (!bodyTemplate.trim()) {
      alert('Email body template is required.');
      return;
    }

    setIsSubmitting(true);
    const idempotencyKey = `idemp_${Date.now()}_${Math.random().toString(36).substring(7)}`;

    try {
      await fetchApi('/api/emails/schedule', {
        method: 'POST',
        headers: {
          'Idempotency-Key': idempotencyKey,
        },
        body: JSON.stringify({
          subject,
          bodyTemplate,
          recipients: leads,
          startTime: scheduledTime.toISOString(),
          delayBetweenMs,
          hourlyLimit,
        }),
      });

      router.push('/dashboard');
    } catch (err: any) {
      alert(`Scheduling error: ${err.message}`);
      setIsSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen bg-[#090d16] text-gray-100">
      <Sidebar />

      <main className="flex-1 p-6 max-w-4xl mx-auto w-full">
        <div className="mb-6 flex items-center justify-between">
          <button
            type="button"
            onClick={() => router.back()}
            className="inline-flex items-center space-x-1.5 text-xs text-gray-400 hover:text-white transition-colors"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Back to Dashboard</span>
          </button>

          <VoiceComposeBtn
            detectedVariables={detectedVars}
            onGenerated={(data) => {
              setSubject(data.subject);
              setBodyTemplate(data.body);
            }}
          />
        </div>

        <div className="rounded-3xl border border-gray-800 bg-[#0e1626] p-6 shadow-xl space-y-6">
          <div className="border-b border-gray-800/80 pb-4">
            <h1 className="text-lg font-bold text-white tracking-tight">Create Cold Outreach Campaign</h1>
            <p className="text-xs text-gray-400 mt-0.5">
              Multi-sender auto-spacing engine with real-time rate limit protection.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5">
            {/* Recipients CSV / Manual */}
            <RecipientChips
              leads={leads}
              onChange={setLeads}
              onVariablesDetected={(v) => setDetectedVars(Array.from(new Set([...detectedVars, ...v])))}
            />

            {/* Subject */}
            <div className="space-y-1">
              <label className="text-xs font-semibold text-gray-300">Subject Line</label>
              <input
                type="text"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="e.g. Quick question for {{firstName}} regarding {{company}}"
                className="w-full rounded-xl border border-gray-800 bg-gray-900/80 px-3.5 py-2.5 text-sm text-gray-100 placeholder-gray-500 focus:border-blue-500 focus:outline-none"
              />
            </div>

            {/* Smart Body Textarea with Tab Autocomplete */}
            <div className="space-y-1">
              <label className="text-xs font-semibold text-gray-300">
                Email Template (Gmail Smart Compose Enabled)
              </label>
              <SmartTextarea
                value={bodyTemplate}
                onChange={setBodyTemplate}
                subject={subject}
                placeholder="Hi {{firstName}}, I noticed {{company}} is scaling rapidly..."
              />
            </div>

            {/* Sending Controls: Spacing & Hourly Cap */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 rounded-xl border border-gray-800 bg-gray-900/40 p-4">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-gray-300 flex items-center space-x-1.5">
                  <Sliders className="h-3.5 w-3.5 text-blue-400" />
                  <span>Delay Between Emails (ms)</span>
                </label>
                <input
                  type="number"
                  min={500}
                  step={500}
                  value={delayBetweenMs}
                  onChange={(e) => setDelayBetweenMs(Number(e.target.value))}
                  className="w-full rounded-lg border border-gray-700 bg-gray-800 px-3 py-1.5 text-xs text-gray-100 focus:outline-none"
                />
                <p className="text-[10px] text-gray-500">Min safe spacing: 2,000ms</p>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-gray-300">Hourly Rate Limit (Per Sender)</label>
                <input
                  type="number"
                  min={1}
                  max={200}
                  value={hourlyLimit}
                  onChange={(e) => setHourlyLimit(Number(e.target.value))}
                  className="w-full rounded-lg border border-gray-700 bg-gray-800 px-3 py-1.5 text-xs text-gray-100 focus:outline-none"
                />
                <p className="text-[10px] text-gray-500">Auto-moves to next hour window on breach</p>
              </div>
            </div>

            {/* Footer with Scheduler and Submit */}
            <div className="flex items-center justify-between pt-4 border-t border-gray-800">
              <SendLaterPopover scheduledTime={scheduledTime} onChange={setScheduledTime} />

              <Button
                type="submit"
                variant="primary"
                size="md"
                isLoading={isSubmitting}
                className="gap-2"
              >
                <Send className="h-4 w-4" />
                <span>Schedule {leads.length > 0 ? `${leads.length} Emails` : 'Campaign'}</span>
              </Button>
            </div>
          </form>
        </div>
      </main>
    </div>
  );
}

