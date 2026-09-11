import { requireRole } from '@/lib/auth/session';
import { getUsersList, getTeamsList } from '@/app/actions/user-actions';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { UserFormModal } from './user-form-modal';
import { Mail } from 'lucide-react';
import { formatDate } from '@/lib/utils';

export default async function AdminUsersPage() {
  await requireRole(['admin']);
  const users = await getUsersList();
  const teams = await getTeamsList();

  const roleVariants: Record<string, 'destructive' | 'purple' | 'blue' | 'success' | 'secondary'> = {
    admin: 'destructive',
    manager: 'purple',
    team_lead: 'blue',
    caller: 'success',
    viewer: 'secondary',
  };

  return (
    <div className="space-y-3">
      {/* Header Bar */}
      <div className="flex items-center justify-end">
        <UserFormModal teams={teams} />
      </div>

      {/* Users Table Card */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between py-3">
          <div>
            <CardTitle className="text-sm">Team Members Directory</CardTitle>
            <CardDescription className="text-xs">
              {users.length} active registered users in system
            </CardDescription>
          </div>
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
                  <th className="py-2.5 px-4">Calling Team</th>
                  <th className="py-2.5 px-4">Phone</th>
                  <th className="py-2.5 px-4">Status</th>
                  <th className="py-2.5 px-4">Created</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800/60 font-sans">
                {users.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-12 text-center text-zinc-500 text-xs">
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
                          {team ? team.name : <span className="text-zinc-400 italic">No Squad Assigned</span>}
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
