'use client';

import { useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { AlertTriangle, RotateCcw, Home } from 'lucide-react';
import Link from 'next/link';

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    // Log unexpected client/server runtime errors for observability
    console.error('Captured by Next.js Global Error Boundary:', error);
  }, [error]);

  return (
    <div className="min-h-screen bg-zinc-950 flex flex-col justify-center items-center p-6 text-zinc-100 font-sans">
      <div className="max-w-md w-full rounded-2xl border border-zinc-800 bg-zinc-900/90 p-8 shadow-2xl space-y-6 text-center backdrop-blur">
        <div className="w-14 h-14 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center mx-auto text-amber-400">
          <AlertTriangle className="w-7 h-7" />
        </div>

        <div className="space-y-2">
          <h2 className="text-xl font-bold tracking-tight text-white">
            Something went wrong
          </h2>
          <p className="text-xs text-zinc-400 leading-relaxed">
            {error.message?.includes('441')
              ? 'A server-side component or database transaction failed to complete. This usually indicates an unreachable database or an exhausted data transfer quota on the PostgreSQL provider.'
              : (error.message || 'An unexpected runtime error occurred while processing this view.')}
          </p>
          {error.digest && (
            <p className="text-[10px] font-mono text-zinc-400 bg-zinc-950 px-2 py-1 rounded inline-block">
              Error Digest: {error.digest}
            </p>
          )}
        </div>

        <div className="flex items-center justify-center gap-3 pt-2">
          <Button
            onClick={() => reset()}
            variant="default"
            size="sm"
            className="flex items-center gap-1.5 font-medium"
          >
            <RotateCcw className="w-4 h-4" />
            Try Again
          </Button>
          <Link href="/contacts">
            <Button
              variant="outline"
              size="sm"
              className="flex items-center gap-1.5 border-zinc-700 hover:bg-zinc-800"
            >
              <Home className="w-4 h-4" />
              Return to Contacts
            </Button>
          </Link>
        </div>
      </div>
    </div>
  );
}
