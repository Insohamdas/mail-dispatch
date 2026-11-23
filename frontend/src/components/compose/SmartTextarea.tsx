'use client';

import React, { useState, useRef, useEffect } from 'react';
import { fetchApi } from '../../lib/api';
import { Sparkles } from 'lucide-react';

export interface SmartTextareaProps {
  value: string;
  onChange: (val: string) => void;
  subject?: string;
  placeholder?: string;
  className?: string;
}

export const SmartTextarea: React.FC<SmartTextareaProps> = ({
  value,
  onChange,
  subject,
  placeholder,
}) => {
  const [suggestion, setSuggestion] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const debounceTimerRef = useRef<NodeJS.Timeout | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
    if (abortControllerRef.current) abortControllerRef.current.abort();

    if (!value || value.length < 5) {
      setSuggestion('');
      return;
    }

    debounceTimerRef.current = setTimeout(async () => {
      setIsLoading(true);
      abortControllerRef.current = new AbortController();

      try {
        const res = await fetchApi<{ suggestion: string }>('/api/ai/autocomplete', {
          method: 'POST',
          body: JSON.stringify({ currentText: value, subject }),
          signal: abortControllerRef.current.signal,
        });

        if (res.suggestion) {
          setSuggestion(res.suggestion);
        } else {
          setSuggestion('');
        }
      } catch (err) {
        setSuggestion('');
      } finally {
        setIsLoading(false);
      }
    }, 450);

    return () => {
      if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
    };
  }, [value, subject]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Tab' && suggestion) {
      e.preventDefault();
      onChange(value + suggestion);
      setSuggestion('');
    } else if (e.key === 'Escape') {
      setSuggestion('');
    }
  };

  return (
    <div className="relative w-full">
      <div className="relative">
        <textarea
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={placeholder || 'Write your email body template using {{firstName}}, {{company}}...'}
          rows={8}
          className="w-full rounded-xl border border-gray-800 bg-gray-900/80 p-3.5 text-sm text-gray-100 placeholder-gray-500 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 font-sans leading-relaxed resize-none"
        />

        {suggestion && (
          <div className="absolute bottom-3 right-3 flex items-center space-x-1.5 px-2.5 py-1 rounded-md bg-blue-950/80 border border-blue-800/80 text-[11px] text-blue-300 pointer-events-none">
            <Sparkles className="h-3 w-3 text-blue-400" />
            <span>Tab to accept: &quot;{suggestion.slice(0, 24)}...&quot;</span>
          </div>
        )}
      </div>

      <div className="flex justify-between items-center mt-1 px-1 text-[11px] text-gray-500">
        <span>Variables supported: <code className="text-blue-400 font-mono">{"{{firstName}}"}</code>, <code className="text-blue-400 font-mono">{"{{company}}"}</code></span>
        {isLoading && <span className="text-blue-400">AI autocomplete predicting...</span>}
      </div>
    </div>
  );
};

