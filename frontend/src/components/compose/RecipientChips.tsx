'use client';

import React, { useRef, useState } from 'react';
import { UploadCloud, X } from 'lucide-react';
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
          className="border border-[#00a854] text-[#00a854] bg-[#00a854]/5 rounded-full px-3 py-1 text-xs font-medium inline-flex items-center gap-1.5 shadow-2xs"
        >
          <span>{r.email}</span>
          <button
            type="button"
            onClick={() => removeRecipient(i)}
            className="hover:text-rose-600 transition-colors p-0.5"
          >
            <X className="h-3 w-3" />
          </button>
        </span>
      ))}

      {overflowCount > 0 && !showAllChips && (
        <button
          type="button"
          onClick={() => setShowAllChips(true)}
          className="border border-[#00a854] text-[#00a854] bg-[#00a854]/5 rounded-full px-2.5 py-1 text-xs font-semibold hover:bg-[#00a854]/10 transition-colors"
        >
          +{overflowCount}
        </button>
      )}

      {showAllChips && overflowCount > 0 && (
        <button
          type="button"
          onClick={() => setShowAllChips(false)}
          className="text-[11px] text-zinc-400 hover:text-zinc-600 underline px-1"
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
        className="text-xs text-zinc-800 placeholder:text-zinc-400 focus:outline-none min-w-[140px] flex-1 bg-transparent py-1"
      />

      <div className="ml-auto flex items-center gap-1 shrink-0">
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="text-[#00a854] hover:text-[#009247] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer px-2 py-1 rounded-lg hover:bg-emerald-50 transition-colors"
        >
          <UploadCloud className="h-3.5 w-3.5" />
          <span>Upload List</span>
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
