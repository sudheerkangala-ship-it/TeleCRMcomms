'use client';

import { useState } from 'react';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  PhoneCall,
  Search,
  Building2,
  User,
  Clock,
  ExternalLink,
  CheckCircle2,
  Flame,
  Activity,
  Calendar,
} from 'lucide-react';
import Link from 'next/link';
import { formatDate } from '@/lib/utils';
import { formatCallDuration } from '@/lib/calling/rules';
import { UserRole } from '@/lib/auth/roles';
import { ColumnFilter, type ColumnDefinition } from '@/components/ui/column-filter';
import { Contact360Drawer } from '@/components/contacts/contact-360-drawer';

export const LOGS_COLUMNS: ColumnDefinition[] = [
  { id: 'index', label: '#' },
  { id: 'contact', label: 'Contact & Enterprise', alwaysVisible: true },
  { id: 'caller', label: 'Caller Agent' },
  { id: 'disposition', label: 'Disposition' },
  { id: 'duration', label: 'Talk Time' },
  { id: 'notes', label: 'Interaction Notes' },
  { id: 'date', label: 'Logged At' },
  { id: 'action', label: '360 View', alwaysVisible: true },
];

export interface CallLogItem {
  id: string;
  contactId: string | null;
  callerId: string;
  dispositionId?: string | null;
  duration?: number | null;
  durationSeconds?: number | null;
  notes?: string | null;
  sentiment?: string | null;
  createdAt: Date;
  contactFirstName?: string | null;
  contactLastName?: string | null;
  contactPhone?: string | null;
  companyName?: string | null;
  callerFirstName?: string | null;
  callerLastName?: string | null;
  dispositionName?: string | null;
  dispositionCategory?: string | null;
}

interface CallLogsClientProps {
  initialLogs: CallLogItem[];
  currentUserRole: UserRole;
}

export function CallLogsClient({ initialLogs, currentUserRole }: CallLogsClientProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [drawerContactId, setDrawerContactId] = useState<string | null>(null);
  const [visibleColumns, setVisibleColumns] = useState<string[]>(() =>
    LOGS_COLUMNS.map((c) => c.id)
  );
  const [categoryFilter, setCategoryFilter] = useState<'all' | 'positive' | 'neutral' | 'negative'>('all');

  const isColVisible = (id: string) => visibleColumns.includes(id);

  const filtered = initialLogs.filter((log) => {
    if (categoryFilter !== 'all' && log.dispositionCategory !== categoryFilter) {
      return false;
    }
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchName = `${log.contactFirstName || ''} ${log.contactLastName || ''}`.toLowerCase().includes(q);
      const matchCompany = (log.companyName || '').toLowerCase().includes(q);
      const matchPhone = (log.contactPhone || '').includes(q);
      const matchCaller = `${log.callerFirstName || ''} ${log.callerLastName || ''}`.toLowerCase().includes(q);
      const matchDisp = (log.dispositionName || '').toLowerCase().includes(q);
      const matchNotes = (log.notes || '').toLowerCase().includes(q);
      return matchName || matchCompany || matchPhone || matchCaller || matchDisp || matchNotes;
    }
    return true;
  });

  // Calculate summary metrics
  const totalCalls = initialLogs.length;
  const totalTalkSeconds = initialLogs.reduce((acc, log) => acc + (log.duration || log.durationSeconds || 0), 0);
  const positiveCalls = initialLogs.filter((log) => log.dispositionCategory === 'positive').length;
  const avgDuration = totalCalls > 0 ? Math.round(totalTalkSeconds / totalCalls) : 0;

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between gap-3">
        <Badge variant="outline" className="text-[10px] uppercase font-mono tracking-wider bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400 border-emerald-300 dark:border-emerald-800">
          Live Audited
        </Badge>

        <div className="flex items-center gap-2">
          <Link href="/calling">
            <Button size="sm" className="h-8 gap-1.5 text-xs bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm">
              <PhoneCall className="h-3.5 w-3.5" />
              Open Calling Console
            </Button>
          </Link>
        </div>
      </div>

      {/* KPI Metric Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        <Card className="border-l-4 border-l-blue-600 shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between pb-1 pt-3 px-3.5">
            <CardTitle className="text-[11px] font-medium text-zinc-500">Total Calls Logged</CardTitle>
            <PhoneCall className="w-3.5 h-3.5 text-blue-600" />
          </CardHeader>
          <CardContent className="px-3.5 pb-3 pt-0">
            <div className="text-lg font-bold text-zinc-900 dark:text-zinc-50">{totalCalls}</div>
            <p className="text-[10px] text-zinc-400 mt-0.5">Across current scope</p>
          </CardContent>
        </Card>

        <Card className="border-l-4 border-l-[#FF4D00] shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between pb-1 pt-3 px-3.5">
            <CardTitle className="text-[11px] font-medium text-zinc-500">Cumulative Talk Time</CardTitle>
            <Clock className="w-3.5 h-3.5 text-[#FF4D00]" />
          </CardHeader>
          <CardContent className="px-3.5 pb-3 pt-0">
            <div className="text-lg font-bold text-zinc-900 dark:text-zinc-50 font-mono">
              {formatCallDuration(totalTalkSeconds)}
            </div>
            <p className="text-[10px] text-zinc-400 mt-0.5">Productive telephone time</p>
          </CardContent>
        </Card>

        <Card className="border-l-4 border-l-emerald-600 shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between pb-1 pt-3 px-3.5">
            <CardTitle className="text-[11px] font-medium text-zinc-500">Positive Outcomes</CardTitle>
            <Flame className="w-3.5 h-3.5 text-emerald-600" />
          </CardHeader>
          <CardContent className="px-3.5 pb-3 pt-0">
            <div className="text-lg font-bold text-emerald-600 dark:text-emerald-400">
              {positiveCalls} <span className="text-xs font-normal text-zinc-400">({totalCalls > 0 ? Math.round((positiveCalls / totalCalls) * 100) : 0}%)</span>
            </div>
            <p className="text-[10px] text-zinc-400 mt-0.5">Demos, RFPs & Interest</p>
          </CardContent>
        </Card>

        <Card className="border-l-4 border-l-purple-600 shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between pb-1 pt-3 px-3.5">
            <CardTitle className="text-[11px] font-medium text-zinc-500">Avg Call Duration</CardTitle>
            <Activity className="w-3.5 h-3.5 text-purple-600" />
          </CardHeader>
          <CardContent className="px-3.5 pb-3 pt-0">
            <div className="text-lg font-bold text-zinc-900 dark:text-zinc-50 font-mono">
              {formatCallDuration(avgDuration)}
            </div>
            <p className="text-[10px] text-zinc-400 mt-0.5">Per conversation</p>
          </CardContent>
        </Card>
      </div>

      {/* Filter Toolbar */}
      <div className="flex flex-col sm:flex-row gap-2.5 items-center justify-between bg-zinc-50 dark:bg-zinc-900/50 p-2.5 rounded-lg border border-zinc-200 dark:border-zinc-800">
        <div className="relative w-full sm:w-80">
          <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-zinc-400" />
          <input
            type="text"
            placeholder="Search contacts, company, phone, caller, notes..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-8 pr-3 py-1.5 text-xs bg-white dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-md focus:outline-none focus:ring-1 focus:ring-blue-600 text-zinc-800 dark:text-zinc-200 placeholder:text-zinc-400"
          />
        </div>

        <div className="flex items-center justify-between sm:justify-end gap-2 w-full sm:w-auto">
          <div className="flex items-center gap-1.5">
            <span className="text-[11px] text-zinc-400 font-medium hidden sm:inline mr-1">Disposition:</span>
            {(['all', 'positive', 'neutral', 'negative'] as const).map((cat) => (
              <Button
                key={cat}
                variant={categoryFilter === cat ? 'default' : 'outline'}
                size="sm"
                onClick={() => setCategoryFilter(cat)}
                className="h-7 text-xs capitalize"
              >
                {cat}
              </Button>
            ))}
          </div>

          <ColumnFilter
            columns={LOGS_COLUMNS}
            visibleColumns={visibleColumns}
            onChange={setVisibleColumns}
            storageKey="comms_call_logs_columns"
          />
        </div>
      </div>

      {/* Call Logs Table */}
      <Card className="border-zinc-200 dark:border-zinc-800 shadow-sm">
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left border-collapse">
              <thead>
                <tr className="border-b border-zinc-200 dark:border-zinc-800 bg-zinc-50/75 dark:bg-zinc-900/50 text-zinc-500 font-mono uppercase text-[10px]">
                  {isColVisible('index') && <th className="py-2.5 px-3.5 w-8 text-center">#</th>}
                  {isColVisible('contact') && <th className="py-2.5 px-3.5">Contact & Enterprise</th>}
                  {isColVisible('caller') && <th className="py-2.5 px-3.5">Caller Agent</th>}
                  {isColVisible('disposition') && <th className="py-2.5 px-3.5">Disposition</th>}
                  {isColVisible('duration') && <th className="py-2.5 px-3.5">Talk Time</th>}
                  {isColVisible('notes') && <th className="py-2.5 px-3.5">Interaction Notes</th>}
                  {isColVisible('date') && <th className="py-2.5 px-3.5">Logged At</th>}
                  {isColVisible('action') && <th className="py-2.5 px-3.5 text-right">360 View</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                {filtered.length === 0 ? (
                  <tr>
                    <td colSpan={visibleColumns.length} className="py-12 text-center text-zinc-400">
                      No call logs found matching your filters.
                    </td>
                  </tr>
                ) : (
                  filtered.map((log, idx) => (
                    <tr
                      key={log.id}
                      className="hover:bg-zinc-50/75 dark:hover:bg-zinc-900/40 transition-colors"
                    >
                      {isColVisible('index') && (
                        <td className="py-2.5 px-3.5 text-center font-mono text-[11px] text-zinc-400">
                          {idx + 1}
                        </td>
                      )}

                      {isColVisible('contact') && (
                        <td className="py-2.5 px-3.5">
                          <button
                            type="button"
                            onClick={() => log.contactId && setDrawerContactId(log.contactId)}
                            className="font-semibold text-left text-zinc-900 dark:text-zinc-100 hover:text-blue-600 dark:hover:text-blue-400 transition-colors truncate max-w-[200px] block"
                            title={`${log.contactFirstName || 'Enterprise'} ${log.contactLastName || 'Lead'}`}
                          >
                            {log.contactFirstName || 'Enterprise'} {log.contactLastName || 'Lead'}
                          </button>
                          <div className="text-[11px] text-zinc-500 flex items-center gap-1.5 mt-0.5 font-mono truncate max-w-[220px]">
                            <Building2 className="h-3 w-3 shrink-0 text-zinc-400" />
                            <span className="truncate" title={log.companyName || 'Independent'}>
                              {log.companyName || 'Independent'}
                            </span>
                            <span>·</span>
                            <span className="shrink-0">{log.contactPhone || '—'}</span>
                          </div>
                        </td>
                      )}

                      {isColVisible('caller') && (
                        <td className="py-2.5 px-3.5 whitespace-nowrap">
                          <div className="text-zinc-800 dark:text-zinc-200 font-medium flex items-center gap-1">
                            <User className="h-3 w-3 text-zinc-400 shrink-0" />
                            <span>{log.callerFirstName} {log.callerLastName}</span>
                          </div>
                        </td>
                      )}

                      {isColVisible('disposition') && (
                        <td className="py-2.5 px-3.5 whitespace-nowrap">
                          <Badge
                            variant="outline"
                            className={`text-[10px] font-medium ${
                              log.dispositionCategory === 'positive'
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-300 dark:bg-emerald-950/30 dark:text-emerald-400 dark:border-emerald-800'
                                : log.dispositionCategory === 'negative'
                                ? 'bg-red-50 text-red-700 border-red-300 dark:bg-red-950/30 dark:text-red-400 dark:border-red-800'
                                : 'bg-zinc-100 text-zinc-700 border-zinc-300 dark:bg-zinc-800 dark:text-zinc-300 dark:border-zinc-700'
                            }`}
                          >
                            {log.dispositionName || 'Call Completed'}
                          </Badge>
                        </td>
                      )}

                      {isColVisible('duration') && (
                        <td className="py-2.5 px-3.5 font-mono font-medium text-zinc-700 dark:text-zinc-300 whitespace-nowrap">
                          {formatCallDuration(log.duration || log.durationSeconds || 0)}
                        </td>
                      )}

                      {isColVisible('notes') && (
                        <td className="py-2.5 px-3.5 max-w-xs truncate text-zinc-600 dark:text-zinc-400" title={log.notes || ''}>
                          {log.notes || <span className="italic text-zinc-400">No notes recorded</span>}
                        </td>
                      )}

                      {isColVisible('date') && (
                        <td className="py-2.5 px-3.5 text-zinc-500 font-mono text-[11px] whitespace-nowrap">
                          {formatDate(log.createdAt)}
                        </td>
                      )}

                      {isColVisible('action') && (
                        <td className="py-2.5 px-3.5 text-right whitespace-nowrap">
                          {log.contactId ? (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => setDrawerContactId(log.contactId)}
                              className="h-7 px-2 text-xs gap-1 text-blue-600 hover:text-blue-700 dark:text-blue-400 cursor-pointer"
                              title="Open Contact 360 Drawer"
                            >
                              <ExternalLink className="h-3.5 w-3.5" />
                              360 View
                            </Button>
                          ) : (
                            <span className="text-zinc-400 text-[11px]">—</span>
                          )}
                        </td>
                      )}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* Slide-over Contact 360 Drawer */}
      <Contact360Drawer
        contactId={drawerContactId}
        onClose={() => setDrawerContactId(null)}
        currentUserRole={currentUserRole}
      />
    </div>
  );
}
