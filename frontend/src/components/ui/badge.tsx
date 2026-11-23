import React from 'react';
import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: 'default' | 'success' | 'warning' | 'error' | 'info';
}

export const Badge: React.FC<BadgeProps> = ({
  children,
  className,
  variant = 'default',
  ...props
}) => {
  const baseStyles = 'inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold';

  const variants = {
    default: 'bg-gray-800 text-gray-300 border border-gray-700',
    success: 'bg-emerald-950 text-emerald-400 border border-emerald-800',
    warning: 'bg-amber-950 text-amber-400 border border-amber-800',
    error: 'bg-rose-950 text-rose-400 border border-rose-800',
    info: 'bg-blue-950 text-blue-400 border border-blue-800',
  };

  return (
    <span className={twMerge(clsx(baseStyles, variants[variant], className))} {...props}>
      {children}
    </span>
  );
};

