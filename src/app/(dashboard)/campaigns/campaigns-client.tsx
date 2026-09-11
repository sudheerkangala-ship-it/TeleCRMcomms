'use client';

import { useState, useTransition } from 'react';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Megaphone,
  Plus,
  Play,
  Pause,
  XCircle,
  Clock,
  CheckCircle2,
  AlertTriangle,
  Users,
  Send,
  GitBranch,
  Sparkles,
  Search,
} from 'lucide-react';
import Link from 'next/link';
import { formatDate } from '@/lib/utils';
import { toggleCampaignStatusAction } from '@/app/actions/campaign-actions';
import { UserRole } from '@/lib/auth/roles';

interface CampaignItem {
  id: string;
  name: string;
  objective?: string | null;
  channels: string[];
  scheduleType: string;
  throttlePerMinute: number;
  status: string;
  stats?: {
    totalTargeted: number;
    sent: number;
    delivered: number;
    read: number;
    failed: number;
    suppressed: number;
    replied: number;
    rfqsAttributed: number;
    registrationsAttributed: number;
  } | null;
  startedAt?: Date | null;
  completedAt?: Date | null;
  createdAt: Date;
  segmentName?: string | null;
  templateName?: string | null;
}

interface CampaignsClientProps {
  initialCampaigns: CampaignItem[];
  currentUserRole: UserRole;
}

export function CampaignsClient({
  initialCampaigns,
  currentUserRole,
}: CampaignsClientProps) {
  const [campaignsList, setCampaignsList] = useState<CampaignItem[]>(initialCampaigns);
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [isPending, startTransition] = useTransition();

  const canManage = currentUserRole === 'admin' || currentUserRole === 'manager';

  const filtered = campaignsList.filter((c) => {
    if (statusFilter !== 'all' && c.status !== statusFilter) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      return (
        c.name.toLowerCase().includes(q) ||
        c.objective?.toLowerCase().includes(q) ||
        c.segmentName?.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const handleToggleStatus = (id: string, action: 'pause' | 'resume' | 'cancel') => {
    startTransition(async () => {
      try {
        const res = await toggleCampaignStatusAction(id, action);
        if (res.success) {
          setCampaignsList(
            campaignsList.map((c) => (c.id === id ? { ...c, status: res.status } : c))
          );
        }
      } catch (err: unknown) {
        alert(err instanceof Error ? err.message : 'Action failed');
      }
    });
  };

  return (
    <div className="w-full space-y-3">
      {/* Header Controls */}
      <div className="flex items-center justify-between gap-2.5">
        <Badge variant="outline" className="text-[10px] uppercase font-mono tracking-wider bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400 border-emerald-300 dark:border-emerald-800">
          Pacing Engine Active
        </Badge>

        <div className="flex items-center gap-2">
          <Link href="/campaigns/drips">
            <Button variant="outline" size="sm" className="h-8 text-xs gap-1.5">
              <GitBranch className="h-3.5 w-3.5" />
              Drip Sequences
            </Button>
          </Link>
          <Link href="/campaigns/apollo">
            <Button variant="outline" size="sm" className="h-8 text-xs gap-1.5">
              <Sparkles className="h-3.5 w-3.5 text-purple-600" />
              Apollo.io Sync
            </Button>
          </Link>
          {canManage && (
            <Link href="/campaigns/new">
              <Button size="sm" className="h-8 text-xs gap-1.5">
                <Plus className="h-3.5 w-3.5" />
                Launch New Campaign
              </Button>
            </Link>
          )}
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-col sm:flex-row gap-3 items-center justify-between bg-zinc-50 dark:bg-zinc-900/50 p-3 rounded-lg border border-zinc-200 dark:border-zinc-800">
        <div className="relative w-full sm:w-80">
          <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-zinc-400" />
          <input
            type="text"
            placeholder="Search campaigns by name, objective, or segment..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-8 pr-3 py-1.5 text-xs bg-white dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-md focus:outline-none focus:ring-1 focus:ring-primary font-mono"
          />
        </div>

        <div className="flex items-center gap-1.5 w-full sm:w-auto">
          {['all', 'running', 'scheduled', 'completed', 'paused'].map((st) => (
            <Button
              key={st}
              variant={statusFilter === st ? 'default' : 'outline'}
              size="sm"
              onClick={() => setStatusFilter(st)}
              className="h-7 text-xs capitalize"
            >
              {st}
            </Button>
          ))}
        </div>
      </div>

      {/* Campaigns Table */}
      <Card className="border-zinc-200 dark:border-zinc-800 shadow-sm">
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left border-collapse">
              <thead>
                <tr className="border-b border-zinc-200 dark:border-zinc-800 bg-zinc-50/75 dark:bg-zinc-900/50 text-zinc-500 font-mono uppercase text-[10px]">
                  <th className="py-2.5 px-4">Campaign Name & Objective</th>
                  <th className="py-2.5 px-4">Channel</th>
                  <th className="py-2.5 px-4">Audience & Target</th>
                  <th className="py-2.5 px-4">Delivery Progress</th>
                  <th className="py-2.5 px-4">Throttle Pacing</th>
                  <th className="py-2.5 px-4">Status</th>
                  <th className="py-2.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                {filtered.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-12 text-center text-zinc-500">
                      No campaigns found matching your criteria.
                    </td>
                  </tr>
                ) : (
                  filtered.map((camp) => {
                    const total = camp.stats?.totalTargeted || 1;
                    const sent = camp.stats?.sent || 0;
                    const percent = Math.min(100, Math.round((sent / total) * 100));

                    return (
                      <tr
                        key={camp.id}
                        className="hover:bg-zinc-50/50 dark:hover:bg-zinc-900/30 transition-colors"
                      >
                        <td className="py-3 px-4">
                          <div className="font-semibold text-zinc-900 dark:text-zinc-100">
                            {camp.name}
                          </div>
                          <div className="text-[11px] text-zinc-500 max-w-sm truncate mt-0.5">
                            {camp.objective || 'No objective specified'}
                          </div>
                        </td>

                        <td className="py-3 px-4">
                          <div className="flex items-center gap-1 flex-wrap">
                            {camp.channels.map((ch) => (
                              <Badge
                                key={ch}
                                variant="outline"
                                className={`text-[9px] uppercase font-mono ${
                                  ch === 'whatsapp'
                                    ? 'bg-emerald-50 text-emerald-700 border-emerald-300 dark:bg-emerald-950/40 dark:text-emerald-400'
                                    : ch === 'sms'
                                    ? 'bg-blue-50 text-blue-700 border-blue-300 dark:bg-blue-950/40 dark:text-blue-400'
                                    : ch === 'call'
                                    ? 'bg-amber-50 text-amber-700 border-amber-300 dark:bg-amber-950/40 dark:text-amber-400'
                                    : 'bg-purple-50 text-purple-700 border-purple-300 dark:bg-purple-950/40 dark:text-purple-400'
                                }`}
                              >
                                {ch}
                              </Badge>
                            ))}
                          </div>
                        </td>

                        <td className="py-3 px-4">
                          <div className="text-zinc-800 dark:text-zinc-200 font-medium">
                            {camp.segmentName || 'Manual Selection'}
                          </div>
                          <div className="text-[11px] text-zinc-500 font-mono mt-0.5">
                            {camp.stats?.totalTargeted.toLocaleString()} Contacts
                          </div>
                        </td>

                        <td className="py-3 px-4 min-w-[160px]">
                          <div className="flex items-center justify-between text-[11px] font-mono mb-1">
                            <span className="text-zinc-600 dark:text-zinc-400">{percent}%</span>
                            <span className="text-zinc-500">
                              {camp.stats?.delivered.toLocaleString()} Deliv.
                            </span>
                          </div>
                          <div className="w-full bg-zinc-200 dark:bg-zinc-700 h-1.5 rounded-full overflow-hidden">
                            <div
                              className="bg-primary h-full transition-all duration-300"
                              style={{ width: `${percent}%` }}
                            />
                          </div>
                        </td>

                        <td className="py-3 px-4 font-mono text-[11px] text-zinc-700 dark:text-zinc-300">
                          {camp.throttlePerMinute} / min
                        </td>

                        <td className="py-3 px-4">
                          <Badge
                            variant="outline"
                            className={`text-[10px] uppercase font-mono ${
                              camp.status === 'running'
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-300 dark:bg-emerald-950/40 dark:text-emerald-400'
                                : camp.status === 'completed'
                                ? 'bg-blue-50 text-blue-700 border-blue-300 dark:bg-blue-950/40 dark:text-blue-400'
                                : camp.status === 'paused'
                                ? 'bg-amber-50 text-amber-700 border-amber-300 dark:bg-amber-950/40 dark:text-amber-400'
                                : 'bg-zinc-100 text-zinc-700 border-zinc-300 dark:bg-zinc-800 dark:text-zinc-300'
                            }`}
                          >
                            {camp.status}
                          </Badge>
                        </td>

                        <td className="py-3 px-4 text-right">
                          {canManage && (
                            <div className="flex items-center justify-end gap-1">
                              {camp.status === 'running' ? (
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => handleToggleStatus(camp.id, 'pause')}
                                  className="h-7 w-7 p-0 text-amber-600 hover:text-amber-700 hover:bg-amber-50 dark:hover:bg-amber-950/30"
                                  title="Pause Campaign"
                                >
                                  <Pause className="h-3.5 w-3.5" />
                                </Button>
                              ) : camp.status === 'paused' ? (
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => handleToggleStatus(camp.id, 'resume')}
                                  className="h-7 w-7 p-0 text-emerald-600 hover:text-emerald-700 hover:bg-emerald-50 dark:hover:bg-emerald-950/30"
                                  title="Resume Campaign"
                                >
                                  <Play className="h-3.5 w-3.5" />
                                </Button>
                              ) : null}

                              {camp.status !== 'completed' && camp.status !== 'cancelled' && (
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => handleToggleStatus(camp.id, 'cancel')}
                                  className="h-7 w-7 p-0 text-red-600 hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-950/30"
                                  title="Halt Campaign (Kill Switch)"
                                >
                                  <XCircle className="h-3.5 w-3.5" />
                                </Button>
                              )}
                            </div>
                          )}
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
