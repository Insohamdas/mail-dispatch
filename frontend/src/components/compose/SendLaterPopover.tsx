'use client';

import React, { useState, useRef, useEffect, useId } from 'react';
import { CalendarDays, Clock } from 'lucide-react';
import { formatLocalDateTimeInput } from '../../lib/utils';
import styles from './SendLaterPopover.module.css';

const getTomorrowAt = (hour: number) => {
  const date = new Date();
  date.setDate(date.getDate() + 1);
  date.setHours(hour, 0, 0, 0);
  return date;
};

const presets = [
  { label: 'In 2 minutes', getDate: () => new Date(Date.now() + 2 * 60_000) },
  { label: 'In 1 hour', getDate: () => new Date(Date.now() + 60 * 60_000) },
  { label: 'Tomorrow, 10:00 AM', getDate: () => getTomorrowAt(10) },
  { label: 'Tomorrow, 2:00 PM', getDate: () => getTomorrowAt(14) },
];

const buttonFocusClass = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700';

export interface SendLaterPopoverProps {
  scheduledTime?: Date;
  onChange: (d: Date) => void;
  onClose: () => void;
  onSendNow?: () => void;
}

export const SendLaterPopover: React.FC<SendLaterPopoverProps> = ({
  scheduledTime,
  onChange,
  onClose,
  onSendNow,
}) => {
  const popoverRef = useRef<HTMLDivElement>(null);
  const dateInputId = useId();

  const [draftDate, setDraftDate] = useState(() => scheduledTime ?? new Date(Date.now() + 10 * 60_000));

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (popoverRef.current && !popoverRef.current.contains(e.target as Node)) {
        onClose();
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [onClose]);

  const isoString = formatLocalDateTimeInput(draftDate);

  const handleApply = () => {
    onChange(draftDate);
    onClose();
  };

  return (
    <div
      ref={popoverRef}
      className="absolute right-0 top-full z-50 mt-2 w-80 max-w-[calc(100vw-3rem)] rounded-2xl border border-zinc-200 bg-white p-5 text-zinc-800 shadow-xl"
    >
      <h3 className="mb-4 text-base font-semibold leading-5 text-zinc-950">Send Later</h3>

      <div className="mb-4">
        <label htmlFor={dateInputId} className="mb-1.5 block text-xs font-medium text-zinc-600">
          Pick date & time
        </label>
        <div className="group relative">
          <input
            id={dateInputId}
            type="datetime-local"
            value={isoString}
            onChange={(e) => {
              const parsed = new Date(e.target.value);
              if (!isNaN(parsed.getTime())) {
                setDraftDate(parsed);
              }
            }}
            className={`${styles.dateInput} w-full min-w-0 rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2 text-[13px] leading-5 text-zinc-900 transition-colors focus:border-emerald-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-100`}
          />
          <span
            aria-hidden="true"
            className={`${styles.calendarIcon} pointer-events-none absolute right-2 top-1/2 h-7 w-7 -translate-y-1/2 place-items-center rounded-md bg-emerald-50 text-emerald-800 transition-colors group-hover:bg-emerald-100 group-focus-within:bg-emerald-100`}
          >
            <CalendarDays className="h-4 w-4" strokeWidth={1.75} />
          </span>
        </div>
      </div>

      <div className="mb-4 space-y-1">
        <p className="mb-1.5 text-xs font-medium text-zinc-600">
          Quick presets
        </p>
        {presets.map(({ label, getDate }) => {
          const isSelected = Math.abs(draftDate.getTime() - getDate().getTime()) < 60_000;
          return (
            <button
              key={label}
              type="button"
              aria-pressed={isSelected}
              onClick={() => setDraftDate(getDate())}
              className={`group flex w-full items-center justify-between gap-2 rounded-lg border px-3 py-1.5 text-left text-[13px] font-medium leading-5 transition-colors ${buttonFocusClass} ${
                isSelected
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                  : 'border-transparent text-zinc-700 hover:bg-zinc-100 hover:text-zinc-950'
              }`}
            >
              <span>{label}</span>
              <Clock aria-hidden="true" className={`h-3.5 w-3.5 shrink-0 ${isSelected ? 'text-emerald-700' : 'text-zinc-400 group-hover:text-zinc-600'}`} />
            </button>
          );
        })}
      </div>

      <div className="flex items-center justify-between pt-3 border-t border-zinc-100">
        <button
          type="button"
          onClick={onClose}
          className={`rounded-full px-3 py-1.5 text-xs font-medium text-zinc-600 transition-colors hover:bg-zinc-100 hover:text-zinc-900 ${buttonFocusClass}`}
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
              className={`rounded-full px-3 py-1.5 text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-100 hover:text-zinc-900 ${buttonFocusClass}`}
            >
              Send Now
            </button>
          )}

          <button
            type="button"
            onClick={handleApply}
            className={`rounded-full border border-[#00a854] px-4 py-1.5 text-xs font-semibold text-emerald-800 transition-colors hover:bg-emerald-50 ${buttonFocusClass}`}
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
