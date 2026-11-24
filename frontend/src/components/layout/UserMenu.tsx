'use client';

import React, { useState, useRef, useEffect } from 'react';
import Link from 'next/link';
import { User } from '../../types';
import { LogOut, ChevronDown, ArrowUpRight } from 'lucide-react';
import { logout } from '../../lib/api';
import { toast } from 'sonner';

export interface UserMenuProps {
  user: User | null;
  isLoading?: boolean;
}

export const UserMenu: React.FC<UserMenuProps> = ({ user, isLoading = false }) => {
  const [isOpen, setIsOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleLogout = async () => {
    try {
      await logout();
      toast.success('Logged out');
      window.location.href = '/login';
    } catch {
      window.location.href = '/login';
    }
  };

  if (isLoading || !user) {
    return (
      <div className="w-full bg-[#f4f5f6] border border-zinc-200/60 rounded-2xl p-2 flex items-center justify-between gap-2.5 shadow-2xs">
        <div className="flex items-center gap-2.5 min-w-0 flex-1">
          <div className="h-8 w-8 rounded-full bg-zinc-200/80 animate-pulse shrink-0" />
          <div className="min-w-0 flex-1 space-y-1.5">
            <div className="h-3 bg-zinc-200/80 rounded animate-pulse w-24" />
            <div className="h-2.5 bg-zinc-200/60 rounded animate-pulse w-32" />
          </div>
        </div>
      </div>
    );
  }

  const displayName = user.name || user.email.split('@')[0] || 'User';
  const displayEmail = user.email || '';
  const initial = displayName.charAt(0).toUpperCase();

  return (
    <div className="relative select-none" ref={menuRef}>
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        aria-expanded={isOpen}
        aria-haspopup="true"
        className={`w-full border rounded-xl p-2 flex items-center justify-between gap-2.5 transition-all duration-150 text-left cursor-pointer ${
          isOpen
            ? 'bg-zinc-100 border-zinc-300'
            : 'bg-[#f4f5f6] hover:bg-zinc-100 border-zinc-200/80 shadow-2xs'
        }`}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          {user.avatarUrl ? (
            <img
              src={user.avatarUrl}
              alt={displayName}
              referrerPolicy="no-referrer"
              className="h-8 w-8 rounded-full object-cover shrink-0 border border-zinc-200 shadow-2xs"
            />
          ) : (
            <div className="h-8 w-8 rounded-full bg-emerald-100 text-emerald-800 font-semibold text-xs flex items-center justify-center shrink-0 border border-emerald-200 shadow-2xs">
              {initial}
            </div>
          )}
          <div className="min-w-0">
            <p className="text-[13px] font-medium text-[#0d0d0d] leading-tight truncate tracking-[-0.01em]">{displayName}</p>
            <p className="text-xs text-zinc-500 leading-tight truncate mt-0.5">{displayEmail}</p>
          </div>
        </div>
        <ChevronDown
          className={`h-3.5 w-3.5 text-zinc-400 shrink-0 transition-transform duration-200 ease-out ${
            isOpen ? 'rotate-180 text-zinc-700' : ''
          }`}
        />
      </button>

      <div
        className={`absolute left-0 right-0 top-full mt-1.5 z-50 bg-white rounded-xl border border-zinc-200 shadow-md p-1 text-xs transform origin-top transition-all duration-150 ease-out ${
          isOpen
            ? 'opacity-100 scale-100 translate-y-0 pointer-events-auto visible'
            : 'opacity-0 scale-95 -translate-y-1 pointer-events-none invisible'
        }`}
      >
        <div className="px-2.5 py-2 border-b border-zinc-100 mb-1">
          <p className="font-semibold text-xs text-zinc-900 truncate leading-tight tracking-[-0.01em]">{displayName}</p>
          <p className="text-[11px] text-zinc-500 truncate leading-tight mt-0.5">{displayEmail}</p>
        </div>

        <Link
          href="/queue"
          onClick={() => setIsOpen(false)}
          className="flex items-center justify-between px-2.5 py-2 rounded-lg text-zinc-700 hover:bg-zinc-50 hover:text-zinc-900 transition-colors text-xs font-medium group"
        >
          <span>Mail Dispatch Engine</span>
          <ArrowUpRight className="h-3.5 w-3.5 text-zinc-400 group-hover:text-zinc-700 transition-colors" />
        </Link>

        <div className="h-px bg-zinc-100 my-1" />

        <button
          type="button"
          onClick={handleLogout}
          className="w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-rose-600 hover:bg-rose-50/80 transition-colors text-left text-xs font-medium cursor-pointer group"
        >
          <span>Sign out</span>
          <LogOut className="h-3.5 w-3.5 text-rose-400 group-hover:text-rose-600 transition-colors" />
        </button>
      </div>
    </div>
  );
};
