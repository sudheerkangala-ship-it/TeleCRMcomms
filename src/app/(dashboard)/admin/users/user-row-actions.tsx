'use client';

import { useState, useTransition } from 'react';
import { Button } from '@/components/ui/button';
import { Pencil, Trash2, X, Loader2, AlertTriangle } from 'lucide-react';
import { updateUser, deleteUser } from '@/app/actions/user-actions';

interface UserRowActionsProps {
  user: {
    id: string;
    firstName: string;
    lastName: string;
    email: string;
    role: string;
    teamId: string | null;
    phone: string | null;
    isActive: boolean;
    roundRobinEnabled?: boolean;
    subQueue?: string | null;
  };
  teams: Array<{ id: string; name: string; teamType?: string }>;
  currentUserId: string;
  isCurrentUserSuperAdmin: boolean;
}

export function UserRowActions({
  user,
  teams,
  currentUserId,
  isCurrentUserSuperAdmin,
}: UserRowActionsProps) {
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  // Form local state for Edit Modal
  const [firstName, setFirstName] = useState(user.firstName);
  const [lastName, setLastName] = useState(user.lastName);
  const [email, setEmail] = useState(user.email);
  const [role, setRole] = useState(user.role);
  const [teamId, setTeamId] = useState(user.teamId || '');
  const [phone, setPhone] = useState(user.phone || '');
  const [isActive, setIsActive] = useState(user.isActive);
  const [password, setPassword] = useState('');
  const [roundRobinEnabled, setRoundRobinEnabled] = useState(user.roundRobinEnabled ?? true);
  const [subQueue, setSubQueue] = useState(user.subQueue || '');

  const selectedTeam = teams.find((t) => t.id === teamId);
  const isInternTeam = selectedTeam?.teamType === 'interns' || /intern/i.test(selectedTeam?.name || '');

  const isSelf = currentUserId === user.id;
  const isRootAdmin = user.email.toLowerCase() === 'sudheer.kangala@procucev.com';
  const isProtectedSuperAdmin = user.role === 'super_admin' && !isCurrentUserSuperAdmin;

  const canDelete = !isSelf && !isRootAdmin && !isProtectedSuperAdmin;
  const canEdit = !isProtectedSuperAdmin;

  const handleOpenEdit = () => {
    setError(null);
    setFirstName(user.firstName);
    setLastName(user.lastName);
    setEmail(user.email);
    setRole(user.role);
    setTeamId(user.teamId || '');
    setPhone(user.phone || '');
    setIsActive(user.isActive);
    setPassword('');
    setRoundRobinEnabled(user.roundRobinEnabled ?? true);
    setSubQueue(user.subQueue || '');
    setIsEditOpen(true);
  };

  const handleOpenDelete = () => {
    setError(null);
    setIsDeleteOpen(true);
  };

  const handleEditSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    startTransition(async () => {
      const res = await updateUser({
        id: user.id,
        firstName,
        lastName,
        email,
        role,
        teamId: teamId || null,
        phone: phone || null,
        isActive,
        password: password.trim() || undefined,
        roundRobinEnabled,
        subQueue: isInternTeam ? subQueue || null : null,
      });

      if (res.success) {
        setIsEditOpen(false);
      } else {
        setError(res.error || 'Failed to update user');
      }
    });
  };

  const handleDeleteConfirm = () => {
    setError(null);

    startTransition(async () => {
      const res = await deleteUser(user.id);
      if (res.success) {
        setIsDeleteOpen(false);
      } else {
        setError(res.error || 'Failed to delete user');
      }
    });
  };

  return (
    <>
      <div className="flex items-center justify-end gap-1.5">
        <Button
          variant="outline"
          size="sm"
          onClick={handleOpenEdit}
          disabled={!canEdit}
          title={!canEdit ? 'Only Super Admins can edit Super Admin accounts' : 'Edit User'}
          className="h-7 px-2 text-xs border-zinc-200 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-700 dark:text-zinc-300"
        >
          <Pencil className="w-3 h-3 mr-1" />
          Edit
        </Button>

        <Button
          variant="outline"
          size="sm"
          onClick={handleOpenDelete}
          disabled={!canDelete}
          title={
            isSelf
              ? 'You cannot delete your own account'
              : isRootAdmin
                ? 'Root system administrator cannot be deleted'
                : isProtectedSuperAdmin
                  ? 'Only Super Admins can delete Super Admin accounts'
                  : 'Delete User'
          }
          className="h-7 px-2 text-xs border-zinc-200 dark:border-zinc-700 hover:bg-red-50 dark:hover:bg-red-950/40 text-red-600 dark:text-red-400 hover:border-red-300 dark:hover:border-red-800 disabled:opacity-40"
        >
          <Trash2 className="w-3 h-3 mr-1" />
          Delete
        </Button>
      </div>

      {/* Edit User Modal */}
      {isEditOpen && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl max-w-lg w-full shadow-2xl p-6 relative max-h-[90vh] overflow-y-auto">
            <button
              onClick={() => setIsEditOpen(false)}
              className="absolute top-4 right-4 text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="mb-4">
              <h3 className="text-sm font-bold text-zinc-900 dark:text-zinc-50 flex items-center gap-1.5">
                <Pencil className="w-4 h-4 text-blue-600" />
                Edit Team Member
              </h3>
              <p className="text-xs text-zinc-500 mt-0.5">
                Update account details, role access, team squad, and status for {user.firstName} {user.lastName}.
              </p>
            </div>

            {error && (
              <div className="mb-4 p-2.5 rounded bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-xs text-red-600 dark:text-red-400">
                {error}
              </div>
            )}

            <form onSubmit={handleEditSubmit} className="space-y-3.5 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-zinc-700 dark:text-zinc-300 font-medium mb-1">
                    First Name *
                  </label>
                  <input
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                    required
                    className="w-full px-3 py-1.5 rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 focus:ring-1 focus:ring-blue-500 outline-none"
                  />
                </div>
                <div>
                  <label className="block text-zinc-700 dark:text-zinc-300 font-medium mb-1">
                    Last Name *
                  </label>
                  <input
                    value={lastName}
                    onChange={(e) => setLastName(e.target.value)}
                    required
                    className="w-full px-3 py-1.5 rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 focus:ring-1 focus:ring-blue-500 outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-zinc-700 dark:text-zinc-300 font-medium mb-1">
                  Corporate Email *
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  className="w-full px-3 py-1.5 rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 focus:ring-1 focus:ring-blue-500 outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-zinc-700 dark:text-zinc-300 font-medium mb-1">
                    Role *
                  </label>
                  <select
                    value={role}
                    onChange={(e) => setRole(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 focus:ring-1 focus:ring-blue-500 outline-none"
                  >
                    <option value="caller">Caller</option>
                    <option value="team_lead">Team Lead</option>
                    <option value="manager">Manager</option>
                    <option value="admin">Admin</option>
                    <option value="viewer">Viewer</option>
                    {isCurrentUserSuperAdmin && <option value="super_admin">Super Admin</option>}
                  </select>
                </div>
                <div>
                  <label className="block text-zinc-700 dark:text-zinc-300 font-medium mb-1">
                    Calling Team
                  </label>
                  <select
                    value={teamId}
                    onChange={(e) => setTeamId(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 focus:ring-1 focus:ring-blue-500 outline-none"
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
                    className="w-full px-2.5 py-1.5 rounded border border-blue-200 dark:border-blue-800 bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 focus:ring-1 focus:ring-blue-500 outline-none"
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
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+91 98200 12345"
                  className="w-full px-3 py-1.5 rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 focus:ring-1 focus:ring-blue-500 outline-none font-mono"
                />
              </div>

              {/* Status Toggle */}
              <div className="p-3 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-800/40">
                <div className="flex items-center justify-between">
                  <div>
                    <span className="font-medium text-zinc-900 dark:text-zinc-100 block">
                      Account Status
                    </span>
                    <span className="text-[11px] text-zinc-500">
                      {isActive
                        ? 'User can sign in and perform assigned actions'
                        : 'Account is deactivated and cannot log in'}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsActive(!isActive)}
                    className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                      isActive ? 'bg-emerald-600' : 'bg-zinc-300 dark:bg-zinc-700'
                    }`}
                  >
                    <span
                      className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow-lg ring-0 transition duration-200 ease-in-out ${
                        isActive ? 'translate-x-4' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>
              </div>

              {/* Password Reset Field */}
              <div className="pt-1">
                <label className="block text-zinc-700 dark:text-zinc-300 font-medium mb-1">
                  Reset Password (Optional)
                </label>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Leave blank to keep existing password"
                  className="w-full px-3 py-1.5 rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 focus:ring-1 focus:ring-blue-500 outline-none"
                />
                <span className="text-[11px] text-zinc-400 mt-1 block">
                  Enter a new password (min. 6 characters) only if you wish to overwrite credentials.
                </span>
              </div>

              <div className="pt-3 flex justify-end gap-2 border-t border-zinc-100 dark:border-zinc-800">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setIsEditOpen(false)}
                  disabled={isPending}
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={isPending} className="bg-blue-600 hover:bg-blue-700 text-white">
                  {isPending ? (
                    <span className="flex items-center gap-1.5">
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      Saving...
                    </span>
                  ) : (
                    'Save Changes'
                  )}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete User Confirmation Modal */}
      {isDeleteOpen && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl max-w-md w-full shadow-2xl p-6 relative">
            <button
              onClick={() => setIsDeleteOpen(false)}
              className="absolute top-4 right-4 text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-full bg-red-100 dark:bg-red-950/60 flex items-center justify-center text-red-600 dark:text-red-400 shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-zinc-900 dark:text-zinc-50">
                  Delete User Account
                </h3>
                <p className="text-xs text-zinc-500 mt-0.5">
                  Confirm permanent deletion of this team member.
                </p>
              </div>
            </div>

            {error && (
              <div className="mb-4 p-2.5 rounded bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-xs text-red-600 dark:text-red-400">
                {error}
              </div>
            )}

            <div className="space-y-3 text-xs text-zinc-600 dark:text-zinc-300 mb-6 bg-zinc-50 dark:bg-zinc-800/40 p-3 rounded-lg border border-zinc-100 dark:border-zinc-800">
              <p>
                Are you sure you want to delete{' '}
                <strong className="text-zinc-900 dark:text-zinc-100">
                  {user.firstName} {user.lastName}
                </strong>{' '}
                (<span className="font-mono">{user.email}</span>)?
              </p>
              <p className="text-zinc-500">
                This action cannot be undone. Associated squad leadership assignments and contact ownerships will be unassigned automatically.
              </p>
            </div>

            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsDeleteOpen(false)}
                disabled={isPending}
              >
                Cancel
              </Button>
              <Button
                type="button"
                onClick={handleDeleteConfirm}
                disabled={isPending}
                className="bg-red-600 hover:bg-red-700 text-white"
              >
                {isPending ? (
                  <span className="flex items-center gap-1.5">
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    Deleting...
                  </span>
                ) : (
                  <span className="flex items-center gap-1.5">
                    <Trash2 className="w-3.5 h-3.5" />
                    Delete User
                  </span>
                )}
              </Button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
