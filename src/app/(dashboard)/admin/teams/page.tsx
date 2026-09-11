import { requireRole } from '@/lib/auth/session';
import { getTeamsList, getUsersList } from '@/app/actions/user-actions';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { TeamFormModal } from './team-form-modal';
import { formatDate } from '@/lib/utils';

export default async function AdminTeamsPage() {
  await requireRole(['admin', 'manager']);
  const teams = await getTeamsList();
  const users = await getUsersList();

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-end">
        <TeamFormModal users={users} />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
        {teams.map((team) => {
          const members = users.filter((u) => u.teamId === team.id);
          const lead = users.find((u) => u.id === team.leadId);

          return (
            <Card key={team.id} className="relative overflow-hidden border-t-2 border-t-[#003882]">
              <CardHeader className="pb-2.5">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-sm font-semibold">{team.name}</CardTitle>
                  <Badge variant="navy">{members.length} Members</Badge>
                </div>
                <CardDescription className="text-xs mt-1 line-clamp-2">
                  {team.description || 'No operational description provided.'}
                </CardDescription>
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
    </div>
  );
}
