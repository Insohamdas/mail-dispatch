'use client';

import React from 'react';
import { useRouter } from 'next/navigation';
import { ComposeView } from '../../components/compose/ComposeView';

export default function ComposePage() {
  const router = useRouter();

  return (
    <div className="min-h-screen bg-white">
      <ComposeView
        onBack={() => router.push('/dashboard')}
        onScheduledSuccess={() => router.push('/dashboard')}
      />
    </div>
  );
}
