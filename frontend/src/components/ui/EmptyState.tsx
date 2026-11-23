import React from 'react';
import { Mail } from 'lucide-react';
import { cn } from '../../lib/utils';

export interface EmptyStateProps {
  icon?: React.ReactNode;
  title: string;
  description?: string;
  action?: React.ReactNode;
  className?: string;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  icon,
  title,
  description,
  action,
  className,
}) => {
  return (
    <div className={cn('flex flex-col items-center justify-center p-12 text-center', className)}>
      <div className="h-12 w-12 rounded-full bg-zinc-50 border border-zinc-200/60 flex items-center justify-center text-zinc-400 mb-4">
        {icon || <Mail className="h-5 w-5" />}
      </div>
      <h3 className="text-sm font-semibold text-zinc-800">{title}</h3>
      {description && <p className="text-xs text-zinc-500 mt-1 max-w-sm">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
};
