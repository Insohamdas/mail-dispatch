'use client';

import React, { useRef, useState } from 'react';
import { FileSpreadsheet, Upload, X } from 'lucide-react';
import { parseRecipientsFile } from '../../lib/csvParser';
import { ParsedRecipient } from '../../types';
import { toast } from 'sonner';

export interface RecipientChipsProps {
  recipients: ParsedRecipient[];
  onChange: (recipients: ParsedRecipient[]) => void;
  onVariablesDetected?: (vars: string[]) => void;
}

export const RecipientChips: React.FC<RecipientChipsProps> = ({
  recipients,
  onChange,
  onVariablesDetected,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [manualInput, setManualInput] = useState('');
  const [showAllChips, setShowAllChips] = useState(false);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const result = await parseRecipientsFile(file);
      const existingEmails = new Set(recipients.map((r) => r.email.toLowerCase()));
      const newRecipients = result.recipients.filter(
        (r) => !existingEmails.has(r.email.toLowerCase())
      );

      const merged = [...recipients, ...newRecipients];
      onChange(merged);

      if (onVariablesDetected && result.detectedVariables.length > 0) {
        onVariablesDetected(result.detectedVariables);
      }

      toast.success(
        `Loaded ${result.recipients.length} recipients${
          result.detectedVariables.length > 0
            ? ` (${result.detectedVariables.join(', ')})`
            : ''
        }`
      );
    } catch (err: any) {
      toast.error(err.message || 'Failed to parse file');
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault();
      const val = manualInput.trim().replace(',', '');
      if (val && val.includes('@')) {
        const lower = val.toLowerCase();
        if (!recipients.some((r) => r.email.toLowerCase() === lower)) {
          onChange([...recipients, { email: val, variables: {} }]);
        }
        setManualInput('');
      }
    }
  };

  const removeRecipient = (index: number) => {
    onChange(recipients.filter((_, i) => i !== index));
  };

  const maxVisible = 3;
  const visibleRecipients = showAllChips ? recipients : recipients.slice(0, maxVisible);
  const overflowCount = recipients.length - maxVisible;

  return (
    <div className="flex items-center gap-2 flex-1 flex-wrap">
      {visibleRecipients.map((r, i) => (
        <span
          key={i}
          className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-800"
        >
          <span>{r.email}</span>
          <button
            type="button"
            onClick={() => removeRecipient(i)}
            aria-label={`Remove ${r.email}`}
            className="rounded-full p-0.5 transition-colors hover:bg-emerald-100 hover:text-emerald-950 focus-visible:outline focus-visible:outline-2 focus-visible:outline-emerald-700"
          >
            <X className="h-3 w-3" />
          </button>
        </span>
      ))}

      {overflowCount > 0 && !showAllChips && (
        <button
          type="button"
          onClick={() => setShowAllChips(true)}
          className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-800 transition-colors hover:bg-emerald-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-emerald-700"
        >
          +{overflowCount}
        </button>
      )}

      {showAllChips && overflowCount > 0 && (
        <button
          type="button"
          onClick={() => setShowAllChips(false)}
          className="px-1 text-[11px] text-zinc-500 underline hover:text-zinc-800"
        >
          collapse
        </button>
      )}

      <input
        type="email"
        value={manualInput}
        onChange={(e) => setManualInput(e.target.value)}
        onKeyDown={handleKeyDown}
        placeholder={recipients.length === 0 ? 'recipient@example.com' : 'add more...'}
        className="min-w-[140px] flex-1 bg-transparent py-1 text-[13px] text-zinc-800 placeholder:text-zinc-500 focus:outline-none"
      />

      <div className="ml-auto flex items-center gap-1 shrink-0">
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="group inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full border border-emerald-200 px-2.5 py-[3px] text-xs font-semibold text-emerald-800 transition-colors hover:border-emerald-400 hover:bg-emerald-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
        >
          <FileSpreadsheet aria-hidden="true" className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} />
          <span>Upload List</span>
          <span className="ml-0.5 border-l border-emerald-200 pl-1.5 transition-colors group-hover:border-emerald-300">
            <Upload aria-hidden="true" className="h-3.5 w-3.5" strokeWidth={1.75} />
          </span>
        </button>
        <input
          ref={fileInputRef}
          type="file"
          accept=".csv,.txt"
          onChange={handleFileUpload}
          className="hidden"
        />
      </div>
    </div>
  );
};
