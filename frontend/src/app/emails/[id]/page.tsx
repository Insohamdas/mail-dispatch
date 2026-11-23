'use client';

import React, { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { Sidebar } from '../../../components/layout/Sidebar';
import { StatusBadge } from '../../../components/emails/StatusBadge';
import { fetchApi } from '../../../lib/api';
import { Email } from '../../../types';
import { ArrowLeft, ExternalLink, RotateCcw, Mail, Calendar, User, Server } from 'lucide-react';
import { Button } from '../../../components/ui/button';

export default function EmailDetailPage() {
  const params = useParams();
  const router = useRouter();
  const emailId = params.id as string;

  const [email, setEmail] = useState<Email | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isRetrying, setIsRetrying] = useState(false);

  const loadEmail = async () => {
    try {
      const res = await fetchApi<{ email: Email }>(`/api/emails/${emailId}`);
      setEmail(res.email);
    } catch (err: any) {
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (emailId) loadEmail();
  }, [emailId]);

  const handleRetry = async () => {
    if (!email) return;
    setIsRetrying(true);
    try {
      await fetchApi(`/api/emails/${email.id}/retry`, { method: 'POST' });
      await loadEmail();
    } catch (err: any) {
      alert(`Retry failed: ${err.message}`);
    } finally {
      setIsRetrying(false);
    }
  };

  return (
    <div className="flex min-h-screen bg-[#090d16] text-gray-100">
      <Sidebar />

      <main className="flex-1 p-6 max-w-4xl mx-auto w-full">
        <button
          type="button"
          onClick={() => router.back()}
          className="inline-flex items-center space-x-1.5 text-xs text-gray-400 hover:text-white transition-colors mb-6"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back to Dispatches</span>
        </button>

        {isLoading ? (
          <div className="p-12 text-center text-xs text-gray-500">Loading email details...</div>
        ) : !email ? (
          <div className="p-12 text-center text-xs text-rose-400">Email not found.</div>
        ) : (
          <div className="rounded-3xl border border-gray-800 bg-[#0e1626] p-6 shadow-xl space-y-6">
            <div className="flex items-center justify-between border-b border-gray-800 pb-4">
              <div>
                <h1 className="text-lg font-bold text-white tracking-tight">{email.subject}</h1>
                <p className="text-xs text-gray-400 font-mono mt-0.5">ID: {email.id}</p>
              </div>

              <StatusBadge status={email.status} />
            </div>

            {/* Meta Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div className="space-y-1">
                <span className="text-gray-500 font-medium flex items-center space-x-1.5">
                  <Mail className="h-3.5 w-3.5 text-blue-400" />
                  <span>Recipient</span>
                </span>
                <p className="font-semibold text-gray-200">{email.recipient}</p>
              </div>

              <div className="space-y-1">
                <span className="text-gray-500 font-medium flex items-center space-x-1.5">
                  <Server className="h-3.5 w-3.5 text-blue-400" />
                  <span>Assigned Sender</span>
                </span>
                <p className="font-semibold text-gray-200">
                  {email.sender?.displayName} ({email.sender?.email})
                </p>
              </div>

              <div className="space-y-1">
                <span className="text-gray-500 font-medium flex items-center space-x-1.5">
                  <Calendar className="h-3.5 w-3.5 text-blue-400" />
                  <span>Scheduled Time</span>
                </span>
                <p className="font-mono text-gray-300">
                  {new Date(email.scheduledAt).toLocaleString()}
                </p>
              </div>

              {email.sentAt && (
                <div className="space-y-1">
                  <span className="text-gray-500 font-medium flex items-center space-x-1.5">
                    <Calendar className="h-3.5 w-3.5 text-emerald-400" />
                    <span>Delivered At</span>
                  </span>
                  <p className="font-mono text-emerald-300">
                    {new Date(email.sentAt).toLocaleString()}
                  </p>
                </div>
              )}
            </div>

            {email.errorMessage && (
              <div className="p-3 rounded-xl bg-rose-950/40 border border-rose-800/80 text-xs text-rose-300">
                <span className="font-bold">Error Message:</span> {email.errorMessage}
              </div>
            )}

            {/* Email Body Preview */}
            <div className="space-y-2">
              <label className="text-xs font-semibold text-gray-400 uppercase tracking-wider">
                Rendered Content
              </label>
              <div className="rounded-xl border border-gray-800 bg-gray-900/60 p-4 text-xs text-gray-200 font-sans leading-relaxed whitespace-pre-wrap">
                {email.body}
              </div>
            </div>

            {/* Actions */}
            <div className="flex items-center justify-between border-t border-gray-800 pt-4">
              <div>
                {email.previewUrl && (
                  <a
                    href={email.previewUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center space-x-1.5 px-3 py-2 rounded-xl bg-blue-600/20 hover:bg-blue-600/30 border border-blue-500/30 text-blue-400 text-xs font-semibold transition-colors"
                  >
                    <span>View in Ethereal Mail</span>
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                )}
              </div>

              {email.status === 'FAILED' && (
                <Button
                  onClick={handleRetry}
                  isLoading={isRetrying}
                  variant="primary"
                  size="sm"
                  className="gap-1.5"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Retry Dispatch</span>
                </Button>
              )}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

