'use client';

import React, { useState } from 'react';
import { Mail, Shield, CheckCircle2 } from 'lucide-react';
import { fetchApi } from '../../lib/api';

export default function LoginPage() {
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000';

  const handleDevLogin = async () => {
    setIsLoggingIn(true);
    try {
      await fetchApi('/api/auth/dev-login', {
        method: 'POST',
        body: JSON.stringify({ email: 'evaluator@reachinbox.test', name: 'Evaluator' }),
      });
      window.location.href = '/dashboard';
    } catch (e: any) {
      alert(`Login failed: ${e.message}`);
      setIsLoggingIn(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#090d16] p-4">
      <div className="w-full max-w-md rounded-3xl border border-gray-800 bg-[#0e1626] p-8 shadow-2xl">
        <div className="flex flex-col items-center text-center">
          <div className="h-14 w-14 rounded-2xl bg-blue-600 flex items-center justify-center text-white shadow-xl shadow-blue-500/25 mb-4">
            <Mail className="h-7 w-7" />
          </div>
          <h1 className="text-xl font-bold text-white tracking-tight">ReachInbox Scheduler</h1>
          <p className="text-xs text-gray-400 mt-1 max-w-xs">
            Production-grade distributed email queue with BullMQ, Redis AOF, and Elasticsearch.
          </p>
        </div>

        <div className="mt-8 space-y-3">
          <a
            href={`${API_URL}/api/auth/google`}
            className="flex w-full items-center justify-center space-x-2 rounded-xl border border-gray-700 bg-gray-800/80 px-4 py-3 text-sm font-semibold text-white hover:bg-gray-700 transition-colors shadow-sm"
          >
            <svg className="h-4 w-4" viewBox="0 0 24 24">
              <path
                fill="#EA4335"
                d="M12 5c1.6 0 3 .6 4.1 1.7l3.1-3.1C17.3 1.8 14.8 1 12 1 7.5 1 3.7 3.6 1.9 7.3l3.7 2.9C6.5 7.4 9 5 12 5z"
              />
              <path
                fill="#4285F4"
                d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.5h6.5c-.3 1.5-1.1 2.8-2.4 3.7l3.7 2.9c2.2-2 3.7-5 3.7-8.8z"
              />
              <path
                fill="#FBBC05"
                d="M5.6 14.8c-.2-.7-.4-1.5-.4-2.3s.2-1.6.4-2.3L1.9 7.3C.7 9.7 0 12 0 14.5s.7 4.8 1.9 7.2l3.7-2.9z"
              />
              <path
                fill="#34A853"
                d="M12 23.5c3.2 0 6-1.1 8-3l-3.7-2.9c-1.1.7-2.5 1.2-4.3 1.2-3 0-5.5-2.4-6.4-5.3L1.9 16.4C3.7 20.1 7.5 23.5 12 23.5z"
              />
            </svg>
            <span>Sign in with Google</span>
          </a>

          <div className="relative flex py-2 items-center">
            <div className="flex-grow border-t border-gray-800"></div>
            <span className="flex-shrink mx-3 text-[11px] uppercase tracking-wider text-gray-500 font-semibold">
              Or Instant Demo Access
            </span>
            <div className="flex-grow border-t border-gray-800"></div>
          </div>

          <button
            type="button"
            onClick={handleDevLogin}
            disabled={isLoggingIn}
            className="flex w-full items-center justify-center space-x-2 rounded-xl bg-blue-600 hover:bg-blue-700 px-4 py-3 text-sm font-semibold text-white transition-colors shadow-lg shadow-blue-600/30"
          >
            <Shield className="h-4 w-4" />
            <span>{isLoggingIn ? 'Entering...' : 'Instant Demo Login (Evaluator)'}</span>
          </button>
        </div>

        <div className="mt-8 border-t border-gray-800/80 pt-4">
          <div className="space-y-1.5 text-[11px] text-gray-400">
            <div className="flex items-center space-x-2">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
              <span>BullMQ v5 delayed engine with Redis AOF persistence</span>
            </div>
            <div className="flex items-center space-x-2">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
              <span>Atomic Lua rate limiter + automatic hour rollover</span>
            </div>
            <div className="flex items-center space-x-2">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
              <span>Crash recovery boot reconciler (SIGKILL proof)</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

