import { requireRole } from '@/lib/auth/session';
import { getTeamsList, getUsersList } from '@/app/actions/user-actions';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { TeamFormModal } from './team-form-modal';
import { TeamActions } from './team-actions';
import {
  Users,
  Users2,
  Radio,
  Activity,
  SlidersHorizontal,
  UserCheck,
  UserX,
  PhoneCall,
} from 'lucide-react';
import Link from 'next/link';
import { formatDate } from '@/lib/utils';

export default async function AdminTeamsPage() {
  await requireRole(['admin', 'manager']);
  const [teams, users] = await Promise.all([
    getTeamsList(),
    getUsersList(),
  ]);

  const assignedUsersCount = users.filter((u) => !!u.teamId).length;
  const unassignedCallersCount = users.filter(
    (u) => !u.teamId && (u.role === 'caller' || u.role === 'team_lead')
  ).length;
  const roundRobinActiveCount = users.filter(
    (u) => !!u.teamId && u.roundRobinEnabled && u.isActive
  ).length;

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

      {/* Squad Overview Stats Banner */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5">
        <div className="p-3 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 flex items-center gap-3">
          <div className="p-2 rounded-md bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400">
            <Users2 className="w-4 h-4" />
          </div>
          <div>
            <div className="text-[11px] text-zinc-500 font-medium">Total Squads</div>
            <div className="text-base font-bold text-zinc-900 dark:text-zinc-100">{teams.length}</div>
          </div>
        </div>

        <div className="p-3 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 flex items-center gap-3">
          <div className="p-2 rounded-md bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400">
            <UserCheck className="w-4 h-4" />
          </div>
          <div>
            <div className="text-[11px] text-zinc-500 font-medium">Assigned Callers</div>
            <div className="text-base font-bold text-zinc-900 dark:text-zinc-100">{assignedUsersCount}</div>
          </div>
        </div>

        <div className="p-3 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 flex items-center gap-3">
          <div className="p-2 rounded-md bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400">
            <UserX className="w-4 h-4" />
          </div>
          <div>
            <div className="text-[11px] text-zinc-500 font-medium">Unassigned Callers</div>
            <div className="text-base font-bold text-zinc-900 dark:text-zinc-100">{unassignedCallersCount}</div>
          </div>
        </div>

        <div className="p-3 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 flex items-center gap-3">
          <div className="p-2 rounded-md bg-purple-50 dark:bg-purple-950/60 text-purple-600 dark:text-purple-400">
            <PhoneCall className="w-4 h-4" />
          </div>
          <div>
            <div className="text-[11px] text-zinc-500 font-medium">Active Round-Robin</div>
            <div className="text-base font-bold text-zinc-900 dark:text-zinc-100">{roundRobinActiveCount}</div>
          </div>
        </div>
      </div>

      <div className="flex items-center justify-between pt-1">
        <div className="text-xs text-zinc-500">
          Configure calling teams, assign dedicated leads, and allocate caller queues for lead routing.
        </div>
        <TeamFormModal users={users} />
      </div>

      {teams.length === 0 ? (
        <Card className="p-12 text-center text-zinc-500 text-xs">
          No calling teams configured yet. Create your first calling squad using the button above.
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {teams.map((team) => {
            const members = users.filter((u) => u.teamId === team.id);
            const lead = users.find((u) => u.id === team.leadId);

            return (
              <Card key={team.id} className="relative overflow-hidden border-t-2 border-t-[#003882] shadow-sm">
                <CardHeader className="pb-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <CardTitle className="text-sm font-semibold">{team.name}</CardTitle>
                        <Badge variant="navy">{members.length} {members.length === 1 ? 'Caller' : 'Callers'}</Badge>
                      </div>
                      <div className="text-[10px] uppercase font-bold tracking-wider text-blue-600 dark:text-blue-400">
                        {team.teamType === 'buyers'
                          ? 'Buyer Acquisition (Reshma)'
                          : team.teamType === 'sellers'
                          ? 'Sellers & Active Buyers (Govardhan)'
                          : team.teamType === 'interns'
                          ? 'Intern Squads (Subscription)'
                          : 'General Calling Squad'}
                      </div>
                    </div>

                    <TeamActions team={team} members={members} allUsers={users} />
                  </div>
                </CardHeader>

                <CardContent className="space-y-3 pt-0 text-xs">
                  {team.description && (
                    <p className="text-[11px] text-zinc-500 italic line-clamp-2">
                      {team.description}
                    </p>
                  )}

                  <div className="flex items-center justify-between p-2 rounded bg-zinc-50 dark:bg-zinc-800/60 border border-zinc-100 dark:border-zinc-800">
                    <span className="text-zinc-500 text-[11px]">Team Lead:</span>
                    <span className="font-medium text-zinc-900 dark:text-zinc-100 text-xs">
                      {lead ? `${lead.firstName} ${lead.lastName} (${lead.role.replace('_', ' ')})` : 'Unassigned'}
                    </span>
                  </div>

                  <div>
                    <div className="text-[11px] font-semibold text-zinc-400 uppercase tracking-wider mb-1.5 flex items-center justify-between">
                      <span>Assigned Squad Callers</span>
                      <span className="text-[10px] lowercase text-zinc-400">
                        {members.filter((m) => m.roundRobinEnabled && m.isActive).length} active in RR
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto">
                      {members.length > 0 ? (
                        members.map((m) => (
                          <span
                            key={m.id}
                            className="px-2 py-0.5 rounded bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 text-[11px] border border-zinc-200 dark:border-zinc-700/60 flex items-center gap-1"
                          >
                            <span
                              className={`w-1.5 h-1.5 rounded-full ${
                                m.roundRobinEnabled && m.isActive ? 'bg-emerald-500' : 'bg-zinc-400'
                              }`}
                            />
                            {m.firstName} {m.lastName}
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

