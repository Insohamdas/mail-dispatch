'use client';

import React, { useState, useRef, useEffect } from 'react';
import { Calendar, Clock, ChevronDown } from 'lucide-react';

export interface SendLaterPopoverProps {
  scheduledTime: Date;
  onChange: (d: Date) => void;
  isOpen: boolean;
  onClose: () => void;
  onSendNow?: () => void;
}

export const SendLaterPopover: React.FC<SendLaterPopoverProps> = ({
  scheduledTime,
  onChange,
  isOpen,
  onClose,
  onSendNow,
}) => {
  const popoverRef = useRef<HTMLDivElement>(null);

  const [draftDate, setDraftDate] = useState<Date>(scheduledTime);

  useEffect(() => {
    setDraftDate(scheduledTime);
  }, [scheduledTime, isOpen]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (popoverRef.current && !popoverRef.current.contains(e.target as Node)) {
        onClose();
      }
    };
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const getTomorrowAt = (hours: number, minutes = 0) => {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    d.setHours(hours, minutes, 0, 0);
    return d;
  };

  const getInMinutes = (mins: number) => {
    return new Date(Date.now() + mins * 60000);
  };

  const presets = [
    { label: 'In 2 minutes (Quick Test)', date: getInMinutes(2) },
    { label: 'Tomorrow, 10:00 AM', date: getTomorrowAt(10, 0) },
    { label: 'Tomorrow, 11:00 AM', date: getTomorrowAt(11, 0) },
    { label: 'Tomorrow, 3:00 PM', date: getTomorrowAt(15, 0) },
  ];

  const isoString = new Date(draftDate.getTime() - draftDate.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 16);

  const handleApply = () => {
    onChange(draftDate);
    onClose();
  };

  return (
    <div
      ref={popoverRef}
      className="absolute right-0 top-full mt-2 z-50 w-80 bg-white rounded-2xl shadow-xl border border-zinc-200/90 p-5 text-xs text-zinc-800 animate-in fade-in zoom-in-95 duration-100"
    >
      <h3 className="text-sm font-bold text-zinc-900 mb-3">Send Later</h3>

      <div className="relative mb-4">
        <label className="text-[11px] font-semibold text-zinc-500 mb-1 block">
          Pick date & time
        </label>
        <div className="relative flex items-center">
          <input
            type="datetime-local"
            value={isoString}
            onChange={(e) => {
              const parsed = new Date(e.target.value);
              if (!isNaN(parsed.getTime())) {
                setDraftDate(parsed);
              }
            }}
            className="w-full rounded-xl border border-zinc-200 bg-zinc-50/50 px-3 py-2 text-xs text-zinc-800 font-medium focus:outline-none focus:border-emerald-500 focus:bg-white transition-colors"
          />
        </div>
      </div>

      <div className="space-y-1 mb-5">
        <p className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider mb-1 px-1">
          Quick Presets
        </p>
        {presets.map((preset, idx) => (
          <button
            key={idx}
            type="button"
            onClick={() => setDraftDate(preset.date)}
            className={`w-full text-left px-3 py-2 rounded-lg transition-colors flex items-center justify-between text-xs ${
              Math.abs(draftDate.getTime() - preset.date.getTime()) < 60000
                ? 'bg-emerald-50 text-emerald-800 font-semibold border border-emerald-200'
                : 'text-zinc-700 hover:bg-zinc-100'
            }`}
          >
            <span>{preset.label}</span>
            <Clock className="h-3 w-3 text-zinc-400" />
          </button>
        ))}
      </div>

      <div className="flex items-center justify-between pt-3 border-t border-zinc-100">
        <button
          type="button"
          onClick={onClose}
          className="text-xs font-semibold text-zinc-500 hover:text-zinc-800 px-3 py-1.5 transition-colors"
        >
          Cancel
        </button>

        <div className="flex items-center gap-2">
          {onSendNow && (
            <button
              type="button"
              onClick={() => {
                onSendNow();
                onClose();
              }}
              className="text-xs font-semibold text-zinc-700 hover:text-zinc-900 px-3 py-1.5 rounded-full hover:bg-zinc-100 transition-colors"
            >
              Send Now
            </button>
          )}

          <button
            type="button"
            onClick={handleApply}
            className="border-[1.5px] border-[#00a854] text-[#00a854] hover:bg-[#00a854]/5 rounded-full px-5 py-1 text-xs font-semibold transition-colors"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
