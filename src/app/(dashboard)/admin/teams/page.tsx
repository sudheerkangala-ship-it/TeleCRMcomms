import { requireRole } from '@/lib/auth/session';
import { getTeamsList, getUsersList } from '@/app/actions/user-actions';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { TeamFormModal } from './team-form-modal';
import {
  Users,
  Users2,
  Radio,
  Activity,
  SlidersHorizontal,
} from 'lucide-react';
import Link from 'next/link';
import { formatDate } from '@/lib/utils';

export default async function AdminTeamsPage() {
  await requireRole(['admin', 'manager']);
  const [teams, users] = await Promise.all([
    getTeamsList(),
    getUsersList(),
  ]);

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
          className="px-3 py-1.5 rounded-md text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800 flex items-center gap-1.5 shrink-0 transition-colors"
        >
          <Users className="w-3.5 h-3.5" />
          User Management
        </Link>
        <Link
          href="/admin/teams"
          className="px-3 py-1.5 rounded-md bg-[#003882] text-white font-semibold flex items-center gap-1.5 shrink-0"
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

      <div className="flex items-center justify-end">
        <TeamFormModal users={users} />
      </div>

      {teams.length === 0 ? (
        <Card className="p-12 text-center text-zinc-500 text-xs">
          No calling teams configured yet. Create your first calling squad using the button above.
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
          {teams.map((team) => {
            const members = users.filter((u) => u.teamId === team.id);
            const lead = users.find((u) => u.id === team.leadId);

            return (
              <Card key={team.id} className="relative overflow-hidden border-t-2 border-t-[#003882]">
              <CardHeader className="pb-2.5">
                <div className="flex items-center justify-between">
                  <div className="space-y-0.5">
                    <CardTitle className="text-sm font-semibold">{team.name}</CardTitle>
                    <div className="text-[10px] uppercase font-bold tracking-wider text-blue-600 dark:text-blue-400">
                      {team.teamType === 'buyers'
                        ? 'Buyer Acquisition (Reshma)'
                        : team.teamType === 'sellers'
                        ? 'Sellers & Active Buyers (Govardhan)'
                        : team.teamType === 'interns'
                        ? 'Intern Squads (Subscription)'
                        : 'General Squad'}
                    </div>
                  </div>
                  <Badge variant="navy">{members.length} Members</Badge>
                </div>
              </CardHeader>

              <CardContent className="space-y-3 pt-0 text-xs">
                <div className="flex items-center justify-between p-2 rounded bg-zinc-50 dark:bg-zinc-800/60 border border-zinc-100 dark:border-zinc-800">
                  <span className="text-zinc-500">Team Lead:</span>
                  <span className="font-medium text-zinc-900 dark:text-zinc-100">
                    {lead ? `${lead.firstName} ${lead.lastName}` : 'Unassigned'}
                  </span>
                </div>

                <div>
                  <div className="text-[11px] font-semibold text-zinc-400 uppercase tracking-wider mb-1.5">
                    Assigned Callers
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {members.length > 0 ? (
                      members.map((m) => (
                        <span
                          key={m.id}
                          className="px-2 py-0.5 rounded bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 text-[11px] border border-zinc-200 dark:border-zinc-700/60"
                        >
                          {m.firstName} {m.lastName} ({m.role.replace('_', ' ')})
                        </span>
                      ))
                    ) : (
                      <span className="text-zinc-400 italic text-xs">No callers assigned yet</span>
                    )}
                  </div>
                </div>

                <div className="text-[10px] text-zinc-400 pt-2 border-t border-zinc-100 dark:border-zinc-800/60 flex items-center justify-between">
                  <span>Created: {formatDate(team.createdAt)}</span>
                  <span className="font-mono">ID: {team.id.slice(0, 8)}...</span>
                </div>
              </CardContent>
            </Card>
          );
        })}
        </div>
      )}
    </div>
  );
}
