'use client';

import { useState, useTransition } from 'react';
import { Button } from '@/components/ui/button';
import { Plus, X, Loader2 } from 'lucide-react';
import { createTeam } from '@/app/actions/user-actions';

interface TeamFormModalProps {
  users: Array<{ id: string; firstName: string; lastName: string; role: string }>;
}

export function TeamFormModal({ users }: TeamFormModalProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const teamLeads = users.filter((u) => u.role === 'team_lead' || u.role === 'manager');

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);
    const formData = new FormData(e.currentTarget);
    const data = {
      name: formData.get('name') as string,
      teamType: (formData.get('teamType') as string) || 'general',
      leadId: (formData.get('leadId') as string) || null,
      description: (formData.get('description') as string) || null,
    };

    startTransition(async () => {
      const res = await createTeam(data);
      if (res.success) {
        setIsOpen(false);
      } else {
        setError(res.error || 'Failed to create team');
      }
    });
  };

  return (
    <>
      <Button
        onClick={() => setIsOpen(true)}
        className="flex items-center gap-1.5 bg-blue-600 hover:bg-blue-700 text-white"
      >
        <Plus className="w-3.5 h-3.5" />
        New Calling Team
      </Button>

      {isOpen && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl max-w-md w-full shadow-2xl p-6 relative">
            <button
              onClick={() => setIsOpen(false)}
              className="absolute top-4 right-4 text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="mb-4">
              <h3 className="text-sm font-bold text-zinc-900 dark:text-zinc-50">
                Form New Calling Squad
              </h3>
              <p className="text-xs text-zinc-500 mt-0.5">
                Organize tele-callers and business development executives under a Team Lead.
              </p>
            </div>

            {error && (
              <div className="mb-4 p-2.5 rounded bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-xs text-red-600 dark:text-red-400">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-3.5 text-xs">
              <div>
                <label className="block text-zinc-700 dark:text-zinc-300 font-medium mb-1">
                  Team Name *
                </label>
                <input
                  name="name"
                  required
                  placeholder="e.g. South India Heavy Machinery Squad"
                  className="w-full px-3 py-1.5 rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 focus:ring-1 focus:ring-blue-500 outline-none"
                />
              </div>

              <div>
                <label className="block text-zinc-700 dark:text-zinc-300 font-medium mb-1">
                  Team Category / Type *
                </label>
                <select
                  name="teamType"
                  defaultValue="general"
                  className="w-full px-2.5 py-1.5 rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 focus:ring-1 focus:ring-blue-500 outline-none"
                >
                  <option value="general">General Calling Squad</option>
                  <option value="buyers">Buyer Acquisition (Reshma&apos;s Team)</option>
                  <option value="sellers">Seller Quotations & Active Buyers (Govardhan&apos;s Team)</option>
                  <option value="interns">Intern Team (Subscription Upsell)</option>
                </select>
                <span className="text-[11px] text-zinc-400 mt-1 block">
                  Determines automated routing for buyer RFQs, seller quotas, and intern queues.
                </span>
              </div>

              <div>
                <label className="block text-zinc-700 dark:text-zinc-300 font-medium mb-1">
                  Designated Team Lead
                </label>
                <select
                  name="leadId"
                  className="w-full px-2.5 py-1.5 rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 focus:ring-1 focus:ring-blue-500 outline-none"
                >
                  <option value="">Select Team Lead (Optional)</option>
                  {teamLeads.map((tl) => (
                    <option key={tl.id} value={tl.id}>
                      {tl.firstName} {tl.lastName} ({tl.role})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-zinc-700 dark:text-zinc-300 font-medium mb-1">
                  Operational Scope & Description
                </label>
                <textarea
                  name="description"
                  rows={3}
                  placeholder="Target geography, industries, or buyer/seller procurement categories..."
                  className="w-full px-3 py-1.5 rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 focus:ring-1 focus:ring-blue-500 outline-none resize-none"
                />
              </div>

              <div className="pt-2 flex justify-end gap-2 border-t border-zinc-100 dark:border-zinc-800">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setIsOpen(false)}
                  disabled={isPending}
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={isPending}>
                  {isPending ? (
                    <span className="flex items-center gap-1.5">
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      Saving...
                    </span>
                  ) : (
                    'Create Team'
                  )}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
