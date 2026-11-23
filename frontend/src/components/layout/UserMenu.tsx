'use client';

import React from 'react';
import { Avatar } from '../ui/avatar';
import { User } from '../../types';
import { LogOut } from 'lucide-react';
import { fetchApi } from '../../lib/api';

export interface UserMenuProps {
  user: User | null;
}

export const UserMenu: React.FC<UserMenuProps> = ({ user }) => {
  const handleLogout = async () => {
    try {
      await fetchApi('/api/auth/logout', { method: 'POST' });
      window.location.href = '/login';
    } catch {
      window.location.href = '/login';
    }
  };

  if (!user) {
    return (
      <a
        href="/login"
        className="text-xs font-semibold px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white transition-colors"
      >
        Sign In
      </a>
    );
  }

  return (
    <div className="flex items-center space-x-3">
      <Avatar src={user.avatarUrl} name={user.name} />
      <div className="hidden md:block text-left">
        <p className="text-xs font-semibold text-gray-200 leading-tight">{user.name}</p>
        <p className="text-[11px] text-gray-400 leading-tight truncate max-w-[140px]">
          {user.email}
        </p>
      </div>
      <button
        onClick={handleLogout}
        title="Logout"
        className="p-1.5 rounded-lg text-gray-400 hover:text-rose-400 hover:bg-gray-800 transition-colors"
      >
        <LogOut className="h-4 w-4" />
      </button>
    </div>
  );
};

