import { requireRole } from '@/lib/auth/session';
import { getActivityLogs } from '@/app/actions/user-actions';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Activity, Shield, Terminal, Clock, Globe } from 'lucide-react';
import { formatDate } from '@/lib/utils';

export default async function AdminAuditLogPage() {
  await requireRole(['admin', 'manager']);
  const logs = await getActivityLogs(100);

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-end">
        <Badge variant="navy" className="flex items-center gap-1.5">
          <Activity className="w-3.5 h-3.5" />
          {logs.length} Recent Audit Entries
        </Badge>
      </div>

      <Card>
        <CardHeader className="py-3">
          <CardTitle className="text-sm">Activity Records</CardTitle>
          <CardDescription className="text-xs">
            Every entry captures actor id, role, state before/after, origin source, and client IP
          </CardDescription>
        </CardHeader>

        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-zinc-200 dark:border-zinc-800 bg-zinc-50/75 dark:bg-zinc-900/60 text-zinc-500 uppercase tracking-wider font-semibold">
                  <th className="py-2.5 px-4">Timestamp</th>
                  <th className="py-2.5 px-4">Actor & Role</th>
                  <th className="py-2.5 px-4">Entity</th>
                  <th className="py-2.5 px-4">Action</th>
                  <th className="py-2.5 px-4">Payload / State Diff</th>
                  <th className="py-2.5 px-4">Source & IP</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800/60 font-sans">
                {logs.map((log) => (
                  <tr
                    key={log.id}
                    className="hover:bg-zinc-50 dark:hover:bg-zinc-800/40 transition-colors"
                  >
                    <td className="py-3 px-4 whitespace-nowrap text-zinc-500">
                      <div className="flex items-center gap-1.5">
                        <Clock className="w-3 h-3 text-zinc-400" />
                        {formatDate(log.createdAt)}
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex flex-col">
                        <span className="font-mono text-[11px] text-zinc-800 dark:text-zinc-200">
                          {log.actorId ? `${log.actorId.slice(0, 8)}...` : 'System'}
                        </span>
                        {log.actorRole && (
                          <span className="text-[10px] text-zinc-400 font-semibold uppercase">
                            {log.actorRole}
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <Badge variant="outline">{log.entityType}</Badge>
                      {log.entityId && (
                        <span className="block text-[10px] font-mono text-zinc-400 mt-0.5">
                          {log.entityId.slice(0, 10)}
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4">
                      <span className="font-semibold text-zinc-800 dark:text-zinc-200">
                        {log.action}
                      </span>
                    </td>
                    <td className="py-3 px-4 max-w-xs">
                      {log.afterData || log.beforeData ? (
                        <pre className="text-[10px] font-mono bg-zinc-100 dark:bg-zinc-950 p-1.5 rounded text-zinc-700 dark:text-zinc-300 overflow-x-auto max-h-16">
                          {JSON.stringify(log.afterData || log.beforeData, null, 2)}
                        </pre>
                      ) : (
                        <span className="text-zinc-400 italic text-[11px]">-</span>
                      )}
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-1.5 text-zinc-600 dark:text-zinc-300">
                        <Terminal className="w-3 h-3 text-zinc-400" />
                        <span className="uppercase text-[10px] font-bold">{log.source}</span>
                      </div>
                      <span className="text-[10px] font-mono text-zinc-400 flex items-center gap-1 mt-0.5">
                        <Globe className="w-2.5 h-2.5" />
                        {log.ipAddress || '127.0.0.1'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
