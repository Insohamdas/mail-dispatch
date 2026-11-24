'use client';

import React, { useState, useEffect, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { toast } from 'sonner';

function OAuthErrorHandler() {
  const searchParams = useSearchParams();

  useEffect(() => {
    const error = searchParams.get('error');
    if (error) {
      toast.error('Authentication failed. Please try logging in again.');
    }
  }, [searchParams]);

  return null;
}

export default function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';

  const handleEmailLogin = (e: React.FormEvent) => {
    e.preventDefault();
    toast.info('Please sign in using "Login with Google". Direct email/password login is disabled.');
  };

  return (
    <div className="min-h-screen bg-white flex flex-col items-center justify-center p-4">
      <Suspense fallback={null}>
        <OAuthErrorHandler />
      </Suspense>

      <div className="w-full max-w-[420px] bg-white border border-zinc-200/80 rounded-2xl p-8 sm:p-10 shadow-[0_8px_30px_rgb(0,0,0,0.06)]">
        <div className="flex justify-center mb-8">
          <img
            src="/dispatch.svg"
            alt="Dispatch"
            className="w-40 sm:w-44 h-auto object-contain mx-auto"
          />
        </div>

        <a
          href={`${API_URL}/api/auth/google`}
          className="w-full bg-[#e8f5e9] hover:bg-[#dcedc8] text-zinc-900 text-[13px] font-medium py-3 px-4 rounded-xl flex items-center justify-center gap-2.5 transition-colors shadow-sm border border-emerald-100 tracking-[-0.01em]"
        >
          <img
            src="/Google.png"
            alt="Google"
            className="w-[18px] h-[18px] object-contain"
            onError={(e) => {
              const target = e.currentTarget;
              if (!target.src.endsWith('/Google.svg')) {
                target.src = '/Google.svg';
              }
            }}
          />
          <span>Login with Google</span>
        </a>

        <div className="relative my-7 flex items-center justify-center">
          <div className="w-full border-t border-zinc-200" />
          <span className="absolute bg-white px-3 text-xs text-zinc-400 tracking-[-0.01em]">or sign up through email</span>
        </div>

        <form onSubmit={handleEmailLogin} className="space-y-4">
          <div>
            <input
              type="text"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Email ID"
              className="w-full bg-[#f4f7f5] border border-zinc-200/60 rounded-xl px-4 py-3 text-[13px] text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-colors tracking-[-0.01em]"
            />
          </div>

          <div>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Password"
              className="w-full bg-[#f4f7f5] border border-zinc-200/60 rounded-xl px-4 py-3 text-[13px] text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-colors tracking-[-0.01em]"
            />
          </div>

          <button
            type="submit"
            className="w-full mt-2 bg-[#00a854] hover:bg-[#009249] text-white text-[13px] font-medium py-3 px-4 rounded-xl transition-colors shadow-sm cursor-pointer tracking-[-0.01em]"
          >
            Login
          </button>
        </form>
      </div>
    </div>
  );
}
