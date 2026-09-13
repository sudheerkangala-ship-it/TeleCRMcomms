'use client';

import { useTransition, useState } from 'react';
import { toggleUserRoundRobinAction } from '@/app/actions/user-actions';
import { Loader2 } from 'lucide-react';

interface RoundRobinToggleProps {
  userId: string;
  initialEnabled: boolean;
  disabled?: boolean;
}

export function RoundRobinToggle({ userId, initialEnabled, disabled }: RoundRobinToggleProps) {
  const [enabled, setEnabled] = useState(initialEnabled);
  const [isPending, startTransition] = useTransition();

  const handleToggle = () => {
    if (disabled || isPending) return;

    const nextState = !enabled;
    setEnabled(nextState);

    startTransition(async () => {
      const res = await toggleUserRoundRobinAction(userId, nextState);
      if (!res.success) {
        // Rollback on failure
        setEnabled(!nextState);
      }
    });
  };

  return (
    <button
      type="button"
      onClick={handleToggle}
      disabled={disabled || isPending}
      title={enabled ? 'Click to disable lead round-robin' : 'Click to enable lead round-robin'}
      className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-medium border transition-colors cursor-pointer ${
        enabled
          ? 'bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-800 hover:bg-blue-100'
          : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-500 border-zinc-200 dark:border-zinc-700 hover:bg-zinc-200 dark:hover:bg-zinc-700'
      } ${disabled ? 'opacity-50 cursor-not-allowed' : ''}`}
    >
      {isPending ? (
        <Loader2 className="w-2.5 h-2.5 animate-spin" />
      ) : (
        <span className={`w-1.5 h-1.5 rounded-full ${enabled ? 'bg-blue-500' : 'bg-zinc-400'}`} />
      )}
      <span>{enabled ? 'Active RR' : 'Off RR'}</span>
    </button>
  );
}
