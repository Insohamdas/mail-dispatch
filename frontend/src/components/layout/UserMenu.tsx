'use client';

import React, { useState, useRef, useEffect } from 'react';
import { User } from '../../types';
import { LogOut, ExternalLink, ChevronDown } from 'lucide-react';
import { logout } from '../../lib/api';
import { toast } from 'sonner';

export interface UserMenuProps {
  user: User | null;
}

export const UserMenu: React.FC<UserMenuProps> = ({ user }) => {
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

  const displayName = user?.name || 'Oliver Brown';
  const displayEmail = user?.email || 'oliver.brown@domain.io';
  const initial = displayName.charAt(0).toUpperCase();

  return (
    <div className="relative" ref={menuRef}>
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="w-full bg-[#f4f5f6] hover:bg-zinc-200/70 border border-zinc-200/60 rounded-2xl p-2 flex items-center justify-between gap-2.5 transition-colors text-left"
      >
        <div className="flex items-center gap-2.5 min-w-0">
          {user?.avatarUrl ? (
            <img
              src={user.avatarUrl}
              alt={displayName}
              referrerPolicy="no-referrer"
              className="h-8 w-8 rounded-full object-cover shrink-0 border border-zinc-200"
            />
          ) : (
            <div className="h-8 w-8 rounded-full bg-emerald-100 text-emerald-800 font-semibold text-xs flex items-center justify-center shrink-0 border border-emerald-200">
              {initial}
            </div>
          )}
          <div className="min-w-0">
            <p className="text-xs font-semibold text-zinc-900 leading-tight truncate">{displayName}</p>
            <p className="text-[11px] text-zinc-500 leading-tight truncate">{displayEmail}</p>
          </div>
        </div>
        <ChevronDown className={`h-3.5 w-3.5 text-zinc-400 shrink-0 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
      </button>

      {isOpen && (
        <div className="absolute left-0 right-0 top-full mt-1.5 z-50 bg-white rounded-xl border border-zinc-200 shadow-lg py-1 text-xs">
          <div className="px-3 py-2 border-b border-zinc-100">
            <p className="font-semibold text-zinc-800 truncate">{displayName}</p>
            <p className="text-[11px] text-zinc-400 truncate">{displayEmail}</p>
          </div>

          <a
            href="http://localhost:4000/admin/queues"
            target="_blank"
            rel="noreferrer"
            className="flex items-center justify-between px-3 py-2 text-zinc-700 hover:bg-zinc-50 hover:text-zinc-900 transition-colors"
          >
            <span>Bull Board Telemetry</span>
            <ExternalLink className="h-3 w-3 text-zinc-400" />
          </a>

          <button
            onClick={handleLogout}
            className="w-full flex items-center justify-between px-3 py-2 text-rose-600 hover:bg-rose-50 transition-colors text-left"
          >
            <span>Sign out</span>
            <LogOut className="h-3 w-3 text-rose-500" />
          </button>
        </div>
      )}
    </div>
  );
};
