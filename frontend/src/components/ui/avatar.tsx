import React from 'react';
import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

export interface AvatarProps {
  src?: string | null;
  alt?: string;
  name?: string;
  className?: string;
}

export const Avatar: React.FC<AvatarProps> = ({ src, alt, name, className }) => {
  const initials = name
    ? name
        .split(' ')
        .map((n) => n[0])
        .join('')
        .toUpperCase()
        .slice(0, 2)
    : 'U';

  return (
    <div
      className={twMerge(
        clsx(
          'relative flex h-9 w-9 shrink-0 overflow-hidden rounded-full border border-gray-700 bg-gray-800 items-center justify-center text-xs font-semibold text-gray-200',
          className
        )
      )}
    >
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt={alt || name || 'Avatar'} className="h-full w-full object-cover" />
      ) : (
        <span>{initials}</span>
      )}
    </div>
  );
};

