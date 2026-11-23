'use client';

import React from 'react';
import { Calendar, Clock } from 'lucide-react';
import { Popover } from '../ui/popover';

export interface SendLaterPopoverProps {
  scheduledTime: Date;
  onChange: (date: Date) => void;
}

export const SendLaterPopover: React.FC<SendLaterPopoverProps> = ({ scheduledTime, onChange }) => {
  const isImmediate = scheduledTime.getTime() <= Date.now() + 60000;

  const handleQuickSelect = (minutesFromNow: number) => {
    onChange(new Date(Date.now() + minutesFromNow * 60000));
  };

  const isoValue = new Date(scheduledTime.getTime() - scheduledTime.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 16);

  return (
    <Popover
      trigger={
        <button
          type="button"
          className="inline-flex items-center space-x-2 px-3 py-2 rounded-lg border border-gray-700 bg-gray-800/80 text-xs font-semibold text-gray-200 hover:bg-gray-700 transition-colors"
        >
          <Clock className="h-3.5 w-3.5 text-blue-400" />
          <span>
            {isImmediate
              ? 'Send Now'
              : `Scheduled: ${scheduledTime.toLocaleDateString()} ${scheduledTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`}
          </span>
        </button>
      }
    >
      <div className="w-64 space-y-3">
        <p className="text-xs font-bold text-gray-300">Schedule Release Time</p>

        <div className="grid grid-cols-2 gap-1.5 text-xs">
          <button
            type="button"
            onClick={() => handleQuickSelect(0)}
            className="px-2.5 py-1.5 rounded-lg bg-gray-800 hover:bg-gray-700 text-gray-200 text-left"
          >
            Send Right Now
          </button>
          <button
            type="button"
            onClick={() => handleQuickSelect(30)}
            className="px-2.5 py-1.5 rounded-lg bg-gray-800 hover:bg-gray-700 text-gray-200 text-left"
          >
            In 30 Minutes
          </button>
          <button
            type="button"
            onClick={() => handleQuickSelect(60)}
            className="px-2.5 py-1.5 rounded-lg bg-gray-800 hover:bg-gray-700 text-gray-200 text-left"
          >
            In 1 Hour
          </button>
          <button
            type="button"
            onClick={() => handleQuickSelect(1440)}
            className="px-2.5 py-1.5 rounded-lg bg-gray-800 hover:bg-gray-700 text-gray-200 text-left"
          >
            Tomorrow
          </button>
        </div>

        <div className="border-t border-gray-800 pt-2 space-y-1">
          <label className="text-[11px] text-gray-400 font-medium">Custom Date & Time</label>
          <input
            type="datetime-local"
            value={isoValue}
            onChange={(e) => {
              const d = new Date(e.target.value);
              if (!isNaN(d.getTime())) onChange(d);
            }}
            className="w-full rounded-lg border border-gray-700 bg-gray-800 px-2.5 py-1.5 text-xs text-gray-100 focus:outline-none focus:border-blue-500"
          />
        </div>
      </div>
    </Popover>
  );
};

