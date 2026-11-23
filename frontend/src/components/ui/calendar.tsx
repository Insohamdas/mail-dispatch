import React from 'react';

export interface CalendarProps {
  selectedDate: Date;
  onChange: (date: Date) => void;
}

export const Calendar: React.FC<CalendarProps> = ({ selectedDate, onChange }) => {
  const handleDateChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newDate = new Date(e.target.value);
    if (!isNaN(newDate.getTime())) {
      onChange(newDate);
    }
  };

  const isoString = new Date(selectedDate.getTime() - selectedDate.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 16);

  return (
    <div className="flex flex-col space-y-2">
      <label className="text-xs font-semibold text-gray-400">Select Date & Time</label>
      <input
        type="datetime-local"
        value={isoString}
        onChange={handleDateChange}
        className="rounded-lg border border-gray-700 bg-gray-800 px-3 py-2 text-sm text-gray-100 focus:border-blue-500 focus:outline-none"
      />
    </div>
  );
};

