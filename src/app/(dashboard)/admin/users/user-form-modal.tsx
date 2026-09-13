'use client';

import { useState, useTransition } from 'react';
import { Button } from '@/components/ui/button';
import { UserPlus, X, Loader2 } from 'lucide-react';
import { createUser } from '@/app/actions/user-actions';

interface UserFormModalProps {
  teams: Array<{ id: string; name: string; teamType?: string }>;
}

export function UserFormModal({ teams }: UserFormModalProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [selectedTeamId, setSelectedTeamId] = useState<string>('');
  const [roundRobinEnabled, setRoundRobinEnabled] = useState(true);
  const [subQueue, setSubQueue] = useState<string>('');

  const selectedTeam = teams.find((t) => t.id === selectedTeamId);
  const isInternTeam = selectedTeam?.teamType === 'interns' || /intern/i.test(selectedTeam?.name || '');

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);
    const formData = new FormData(e.currentTarget);
    const data = {
      firstName: formData.get('firstName') as string,
      lastName: formData.get('lastName') as string,
      email: formData.get('email') as string,
      role: formData.get('role') as string,
      teamId: selectedTeamId || null,
      phone: (formData.get('phone') as string) || null,
      password: (formData.get('password') as string) || undefined,
      roundRobinEnabled,
      subQueue: isInternTeam ? subQueue || null : null,
    };

    startTransition(async () => {
      const res = await createUser(data);
      if (res.success) {
        setIsOpen(false);
        setSelectedTeamId('');
        setRoundRobinEnabled(true);
        setSubQueue('');
      } else {
        setError(res.error || 'Failed to create user');
      }
    });
  };

  return (
    <>
      <Button
        onClick={() => setIsOpen(true)}
        className="flex items-center gap-1.5 bg-blue-600 hover:bg-blue-700 text-white"
      >
        <UserPlus className="w-3.5 h-3.5" />
        Add User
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
                Register New Team Member
              </h3>
              <p className="text-xs text-zinc-500 mt-0.5">
                Assign role and team permissions in accordance with the RBAC matrix.
              </p>
            </div>

            {error && (
              <div className="mb-4 p-2.5 rounded bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-xs text-red-600 dark:text-red-400">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-3.5 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-zinc-700 dark:text-zinc-300 font-medium mb-1">
                    First Name *
                  </label>
                  <input
                    name="firstName"
                    required
                    placeholder="e.g. Vikram"
                    className="w-full px-3 py-1.5 rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 focus:ring-1 focus:ring-blue-500 outline-none"
                  />
                </div>
                <div>
                  <label className="block text-zinc-700 dark:text-zinc-300 font-medium mb-1">
                    Last Name *
                  </label>
                  <input
                    name="lastName"
                    required
                    placeholder="e.g. Joshi"
                    className="w-full px-3 py-1.5 rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 focus:ring-1 focus:ring-blue-500 outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-zinc-700 dark:text-zinc-300 font-medium mb-1">
                  Corporate Email *
                </label>
                <input
                  name="email"
                  type="email"
                  required
                  placeholder="v.joshi@procucev.com"
                  className="w-full px-3 py-1.5 rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 focus:ring-1 focus:ring-blue-500 outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-zinc-700 dark:text-zinc-300 font-medium mb-1">
                    Role *
                  </label>
                  <select
                    name="role"
                    defaultValue="caller"
                    className="w-full px-2.5 py-1.5 rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 focus:ring-1 focus:ring-blue-500 outline-none"
                  >
                    <option value="caller">Caller</option>
                    <option value="team_lead">Team Lead</option>
                    <option value="manager">Manager</option>
                    <option value="admin">Admin</option>
                    <option value="viewer">Viewer</option>
                  </select>
                </div>
                <div>
                  <label className="block text-zinc-700 dark:text-zinc-300 font-medium mb-1">
                    Calling Team
                  </label>
                  <select
                    name="teamId"
                    value={selectedTeamId}
                    onChange={(e) => setSelectedTeamId(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 focus:ring-1 focus:ring-blue-500 outline-none"
                  >
                    <option value="">None (Unassigned)</option>
                    {teams.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Intern Sub-Queue Selector (Displayed only when Intern Team is selected) */}
              {isInternTeam && (
                <div className="p-2.5 rounded bg-blue-50/50 dark:bg-blue-950/20 border border-blue-100 dark:border-blue-900/50">
                  <label className="block text-blue-900 dark:text-blue-300 font-semibold mb-1">
                    Intern Squad / Sub-Queue *
                  </label>
                  <select
                    value={subQueue}
                    onChange={(e) => setSubQueue(e.target.value)}
                    required
                    className="w-full px-2.5 py-1.5 rounded border border-blue-200 dark:border-blue-800 bg-white dark:bg-zinc-800 focus:ring-1 focus:ring-blue-500 outline-none"
                  >
                    <option value="">Select an intern sub-queue...</option>
                    <option value="subteam_1_registered_sellers">
                      Sub-team 1: Registered Sellers (₹7,500 Subscriptions)
                    </option>
                    <option value="subteam_2_cold_db_sellers">
                      Sub-team 2: Cold DB Sellers (Register & Subscriptions)
                    </option>
                    <option value="subteam_3_self_sourced_sellers">
                      Sub-team 3: Self-Sourced Leads (Direct Intern Ownership)
                    </option>
                  </select>
                  <span className="text-[11px] text-blue-600 dark:text-blue-400 mt-1 block">
                    Defines the specific lead pool this intern will receive and work on.
                  </span>
                </div>
              )}

              {/* Round-Robin Assignment Toggle */}
              <div className="flex items-center justify-between p-2.5 rounded border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-800/40">
                <div>
                  <label className="block font-medium text-zinc-900 dark:text-zinc-100 cursor-pointer">
                    Round-Robin Lead Assignment
                  </label>
                  <span className="text-[11px] text-zinc-500 block">
                    Automatically distribute new pool leads to this member.
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={roundRobinEnabled}
                  onChange={(e) => setRoundRobinEnabled(e.target.checked)}
                  className="w-4 h-4 rounded border-zinc-300 text-blue-600 focus:ring-blue-500 cursor-pointer"
                />
              </div>

              <div>
                <label className="block text-zinc-700 dark:text-zinc-300 font-medium mb-1">
                  Phone Number
                </label>
                <input
                  name="phone"
                  placeholder="+91 98200 12345"
                  className="w-full px-3 py-1.5 rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 focus:ring-1 focus:ring-blue-500 outline-none font-mono"
                />
              </div>

              <div>
                <label className="block text-zinc-700 dark:text-zinc-300 font-medium mb-1">
                  Initial Password (Optional)
                </label>
                <input
                  name="password"
                  type="password"
                  placeholder="Min. 6 characters (e.g. Welcome@123)"
                  className="w-full px-3 py-1.5 rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 focus:ring-1 focus:ring-blue-500 outline-none"
                />
                <span className="text-[11px] text-zinc-400 mt-1 block">
                  Assign credentials now so the user can immediately log in.
                </span>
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
                    'Create User'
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
