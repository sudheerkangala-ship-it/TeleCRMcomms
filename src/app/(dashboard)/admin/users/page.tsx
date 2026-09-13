import { requireRole } from '@/lib/auth/session';
import { getUsersList, getTeamsList } from '@/app/actions/user-actions';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { UserFormModal } from './user-form-modal';
import { UserRowActions } from './user-row-actions';
import { RoundRobinToggle } from './round-robin-toggle';
import {
  Mail,
  Users,
  Users2,
  Radio,
  Activity,
  SlidersHorizontal,
} from 'lucide-react';
import Link from 'next/link';
import { formatDate } from '@/lib/utils';

export default async function AdminUsersPage() {
  const currentUser = await requireRole(['admin']);
  const [users, teams] = await Promise.all([
    getUsersList(),
    getTeamsList(),
  ]);

  const roleVariants: Record<string, 'destructive' | 'purple' | 'blue' | 'success' | 'secondary'> = {
    admin: 'destructive',
    manager: 'purple',
    team_lead: 'blue',
    caller: 'success',
    viewer: 'secondary',
  };

  const subQueueLabels: Record<string, string> = {
    subteam_1_registered_sellers: 'Squad 1: Reg. Sellers (₹7.5k Sub)',
    subteam_2_cold_db_sellers: 'Squad 2: Cold DB (Reg + Sub)',
    subteam_3_self_sourced_sellers: 'Squad 3: Self-Sourced (Direct)',
  };

  return (
    <div className="space-y-4">
      {/* Settings Module Quick Tabs */}
      <div className="flex items-center gap-1.5 border-b border-zinc-200 dark:border-zinc-800 pb-2 overflow-x-auto text-xs">
        <Link
          href="/admin/settings"
          className="px-3 py-1.5 rounded-md text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800 flex items-center gap-1.5 shrink-0 transition-colors"
        >
          <SlidersHorizontal className="w-3.5 h-3.5" />
          System Policies
        </Link>
        <Link
          href="/admin/users"
          className="px-3 py-1.5 rounded-md bg-[#003882] text-white font-semibold flex items-center gap-1.5 shrink-0"
        >
          <Users className="w-3.5 h-3.5" />
          User Management
        </Link>
        <Link
          href="/admin/teams"
          className="px-3 py-1.5 rounded-md text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800 flex items-center gap-1.5 shrink-0 transition-colors"
        >
          <Users2 className="w-3.5 h-3.5" />
          Calling Teams
        </Link>
        <Link
          href="/admin/integrations"
          className="px-3 py-1.5 rounded-md text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800 flex items-center gap-1.5 shrink-0 transition-colors"
        >
          <Radio className="w-3.5 h-3.5" />
          Integrations
        </Link>
        <Link
          href="/admin/audit-log"
          className="px-3 py-1.5 rounded-md text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800 flex items-center gap-1.5 shrink-0 transition-colors"
        >
          <Activity className="w-3.5 h-3.5" />
          Audit Trail
        </Link>
      </div>

      {/* Header Bar */}
      <div className="flex items-center justify-end">
        <UserFormModal teams={teams} />
      </div>

      {/* Users Table Card */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between py-2.5 px-4">
          <span className="text-xs font-medium text-zinc-500 font-mono">Team Members</span>
          <Badge variant="outline">{users.length} Users Total</Badge>
        </CardHeader>

        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-zinc-200 dark:border-zinc-800 bg-zinc-50/75 dark:bg-zinc-900/60 text-zinc-500 uppercase tracking-wider font-semibold">
                  <th className="py-2.5 px-4">Name</th>
                  <th className="py-2.5 px-4">Email</th>
                  <th className="py-2.5 px-4">Role</th>
                  <th className="py-2.5 px-4">Calling Team & Queue</th>
                  <th className="py-2.5 px-4">Round-Robin</th>
                  <th className="py-2.5 px-4">Phone</th>
                  <th className="py-2.5 px-4">Status</th>
                  <th className="py-2.5 px-4">Created</th>
                  <th className="py-2.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800/60 font-sans">
                {users.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="py-12 text-center text-zinc-500 text-xs">
                      No registered users found. Create your first team member using the button above.
                    </td>
                  </tr>
                ) : (
                  users.map((u) => {
                    const team = teams.find((t) => t.id === u.teamId);
                    return (
                      <tr
                        key={u.id}
                        className="hover:bg-zinc-50 dark:hover:bg-zinc-800/40 transition-colors"
                      >
                        <td className="py-3 px-4 font-medium text-zinc-900 dark:text-zinc-100">
                          {u.firstName} {u.lastName}
                        </td>
                        <td className="py-3 px-4 text-zinc-600 dark:text-zinc-300 flex items-center gap-1.5">
                          <Mail className="w-3 h-3 text-zinc-400" />
                          {u.email}
                        </td>
                        <td className="py-3 px-4">
                          <Badge variant={roleVariants[u.role] || 'secondary'} className="capitalize">
                            {u.role.replace('_', ' ')}
                          </Badge>
                        </td>
                        <td className="py-3 px-4 text-zinc-600 dark:text-zinc-400">
                          <div>
                            {team ? (
                              <span className="font-medium text-zinc-900 dark:text-zinc-200">
                                {team.name}
                              </span>
                            ) : (
                              <span className="text-zinc-400 italic">No Squad Assigned</span>
                            )}
                            {u.subQueue && subQueueLabels[u.subQueue] && (
                              <div className="mt-0.5">
                                <span className="inline-block px-1.5 py-0.5 rounded text-[10px] font-medium bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-900">
                                  {subQueueLabels[u.subQueue]}
                                </span>
                              </div>
                            )}
                          </div>
                        </td>
                        <td className="py-3 px-4">
                          <RoundRobinToggle
                            userId={u.id}
                            initialEnabled={u.roundRobinEnabled ?? true}
                          />
                        </td>
                        <td className="py-3 px-4 text-zinc-600 dark:text-zinc-300 font-mono">
                          {u.phone || '—'}
                        </td>
                        <td className="py-3 px-4">
                          {u.isActive ? (
                            <span className="inline-flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400 font-medium">
                              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                              Active
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1.5 text-zinc-400 font-medium">
                              <span className="w-1.5 h-1.5 rounded-full bg-zinc-400" />
                              Inactive
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-zinc-500 whitespace-nowrap">
                          {formatDate(u.createdAt)}
                        </td>
                        <td className="py-3 px-4 text-right">
                          <UserRowActions
                            user={u}
                            teams={teams}
                            currentUserId={currentUser.id}
                            isCurrentUserSuperAdmin={currentUser.role === 'super_admin'}
                          />
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
