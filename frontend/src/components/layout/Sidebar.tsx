'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Mail, Clock, Send, BarChart3, Settings, ExternalLink, Sparkles } from 'lucide-react';

export const Sidebar: React.FC = () => {
  const pathname = usePathname();

  const links = [
    { name: 'Dashboard', href: '/dashboard', icon: BarChart3 },
    { name: 'New Campaign', href: '/compose', icon: Sparkles },
    { name: 'Scheduled', href: '/dashboard?tab=scheduled', icon: Clock },
    { name: 'Sent Emails', href: '/dashboard?tab=sent', icon: Send },
  ];

  return (
    <aside className="w-64 border-r border-gray-800 bg-[#0c121e] flex flex-col justify-between p-4 shrink-0 h-screen sticky top-0">
      <div>
        <div className="flex items-center space-x-3 px-3 py-4 mb-6">
          <div className="h-9 w-9 rounded-xl bg-blue-600 flex items-center justify-center text-white shadow-lg shadow-blue-500/30">
            <Mail className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-base font-bold text-white tracking-tight">ReachInbox</h1>
            <p className="text-xs text-gray-400 font-medium">Job Scheduler</p>
          </div>
        </div>

        <nav className="space-y-1">
          {links.map((link) => {
            const Icon = link.icon;
            const isActive = pathname === link.href || (link.href.includes('?') && pathname === '/dashboard');
            return (
              <Link
                key={link.name}
                href={link.href}
                className={`flex items-center space-x-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-blue-600/15 text-blue-400 border border-blue-500/20'
                    : 'text-gray-400 hover:bg-gray-800/60 hover:text-gray-200'
                }`}
              >
                <Icon className="h-4 w-4" />
                <span>{link.name}</span>
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="space-y-2 pt-4 border-t border-gray-800/80">
        <a
          href="http://localhost:5000/admin/queues"
          target="_blank"
          rel="noreferrer"
          className="flex items-center justify-between px-3 py-2 rounded-lg text-xs font-semibold text-gray-400 hover:text-white hover:bg-gray-800/50 transition-colors"
        >
          <span className="flex items-center space-x-2">
            <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse"></span>
            <span>Bull Board Telemetry</span>
          </span>
          <ExternalLink className="h-3.5 w-3.5" />
        </a>

        <div className="px-3 py-2 text-[11px] text-gray-500">
          ReachInbox Scheduler v1.0.0
        </div>
      </div>
    </aside>
  );
};

