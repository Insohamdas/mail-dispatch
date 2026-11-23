'use client';

import React, { useRef, useState } from 'react';
import { UploadCloud, X, Users } from 'lucide-react';
import { parseLeadCsv, ParsedLead } from '../../lib/csvParser';

export interface RecipientChipsProps {
  leads: ParsedLead[];
  onChange: (leads: ParsedLead[]) => void;
  onVariablesDetected?: (vars: string[]) => void;
}

export const RecipientChips: React.FC<RecipientChipsProps> = ({
  leads,
  onChange,
  onVariablesDetected,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [manualInput, setManualInput] = useState('');

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const result = await parseLeadCsv(file);
      onChange([...leads, ...result.leads]);
      if (onVariablesDetected) {
        onVariablesDetected(result.detectedVariables);
      }
    } catch (err: any) {
      alert(`CSV parsing error: ${err.message}`);
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleManualAdd = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault();
      const trimmed = manualInput.trim().replace(',', '');
      if (trimmed && trimmed.includes('@')) {
        onChange([...leads, { email: trimmed, variables: {} }]);
        setManualInput('');
      }
    }
  };

  const removeLead = (index: number) => {
    onChange(leads.filter((_, i) => i !== index));
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <label className="text-xs font-semibold text-gray-300 flex items-center space-x-1.5">
          <Users className="h-3.5 w-3.5 text-blue-400" />
          <span>Recipients ({leads.length} leads loaded)</span>
        </label>

        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="inline-flex items-center space-x-1 text-xs font-semibold text-blue-400 hover:text-blue-300 transition-colors"
        >
          <UploadCloud className="h-3.5 w-3.5" />
          <span>Upload CSV / TXT</span>
        </button>
        <input
          ref={fileInputRef}
          type="file"
          accept=".csv,.txt"
          onChange={handleFileUpload}
          className="hidden"
        />
      </div>

      <div className="min-h-[70px] max-h-36 overflow-y-auto rounded-xl border border-gray-800 bg-gray-900/60 p-2 flex flex-wrap gap-1.5 items-center">
        {leads.map((lead, idx) => (
          <span
            key={idx}
            className="inline-flex items-center space-x-1 px-2.5 py-1 rounded-lg bg-gray-800 text-gray-200 text-xs border border-gray-700/80"
          >
            <span>{lead.email}</span>
            <button
              type="button"
              onClick={() => removeLead(idx)}
              className="text-gray-400 hover:text-rose-400 transition-colors ml-1"
            >
              <X className="h-3 w-3" />
            </button>
          </span>
        ))}

        <input
          type="email"
          value={manualInput}
          onChange={(e) => setManualInput(e.target.value)}
          onKeyDown={handleManualAdd}
          placeholder={leads.length === 0 ? "Type email + press Enter, or upload CSV..." : "Add more..."}
          className="flex-1 min-w-[200px] bg-transparent text-xs text-gray-200 placeholder-gray-500 focus:outline-none px-2 py-1"
        />
      </div>
    </div>
  );
};

