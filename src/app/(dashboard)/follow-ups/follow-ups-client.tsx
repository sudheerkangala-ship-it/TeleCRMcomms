'use client';

import { useState, useEffect, useTransition } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import {
  Calendar,
  Clock,
  AlertTriangle,
  CheckCircle2,
  PhoneCall,
  RotateCcw,
  User,
  ShieldAlert,
  ArrowRight,
  Filter,
} from 'lucide-react';
import Link from 'next/link';
import { formatDate } from '@/lib/utils';
import { rescheduleFollowUpAction, completeFollowUpAction } from '@/app/actions/calling-actions';
import { UserRole } from '@/lib/auth/roles';

interface FollowUpItem {
  id: string;
  contactId: string;
  dueAt: Date;
  channel: string;
  purpose: string;
  notes?: string | null;
  status: string;
  rescheduleCount: number;
  contactFirstName?: string | null;
  contactLastName?: string | null;
  contactPhone?: string | null;
  assigneeFirstName?: string | null;
  assigneeLastName?: string | null;
  isOverdue: boolean;
  overdueHours: number;
  isEscalated: boolean;
  isExcessiveReschedule: boolean;
}

interface FollowUpsClientProps {
  initialFollowUps: FollowUpItem[];
  currentUserRole: UserRole;
  initialFilter?: 'all' | 'overdue' | 'today' | 'upcoming';
}

export function FollowUpsClient({
  initialFollowUps,
  currentUserRole,
  initialFilter = 'all',
}: FollowUpsClientProps) {
  const [followUpsList, setFollowUpsList] = useState<FollowUpItem[]>(initialFollowUps);
  const [activeFilter, setActiveFilter] = useState<'all' | 'overdue' | 'today' | 'upcoming'>(initialFilter);
  const [assigneeFilter, setAssigneeFilter] = useState('all');
  const [rescheduleTarget, setRescheduleTarget] = useState<FollowUpItem | null>(null);
  const [newDueDate, setNewDueDate] = useState('');
  const [rescheduleReason, setRescheduleReason] = useState('');
  const [isPending, startTransition] = useTransition();

  const uniqueAssignees = Array.from(
    new Set(
      followUpsList
        .map((f) => `${f.assigneeFirstName || ''} ${f.assigneeLastName || ''}`.trim())
        .filter(Boolean)
    )
  );

  useEffect(() => {
    if (initialFilter) {
      setActiveFilter(initialFilter);
    }
  }, [initialFilter]);

  const filtered = followUpsList.filter((f) => {
    if (activeFilter === 'overdue' && !f.isOverdue) return false;
    if (activeFilter === 'today' && f.isOverdue) return false;
    if (assigneeFilter !== 'all') {
      const fullName = `${f.assigneeFirstName || ''} ${f.assigneeLastName || ''}`.trim();
      if (fullName !== assigneeFilter) return false;
    }
    return true;
  });

  const handleRescheduleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!rescheduleTarget || !newDueDate) return;

    startTransition(async () => {
      await rescheduleFollowUpAction({
        id: rescheduleTarget.id,
        newDueAt: new Date(newDueDate).toISOString(),
        reason: rescheduleReason || 'Caller rescheduled follow-up',
      });

      // Update state locally
      setFollowUpsList(
        followUpsList.map((item) =>
          item.id === rescheduleTarget.id
            ? {
                ...item,
                dueAt: new Date(newDueDate),
                isOverdue: false,
                isEscalated: false,
                rescheduleCount: item.rescheduleCount + 1,
                isExcessiveReschedule: item.rescheduleCount + 1 >= 3,
              }
            : item
        )
      );
      setRescheduleTarget(null);
      setNewDueDate('');
      setRescheduleReason('');
    });
  };

  const handleMarkComplete = (id: string) => {
    startTransition(async () => {
      await completeFollowUpAction(id, 'Completed via Follow-ups console');
      setFollowUpsList(followUpsList.filter((item) => item.id !== id));
    });
  };

  const overdueCount = followUpsList.filter((f) => f.isOverdue).length;
  const escalatedCount = followUpsList.filter((f) => f.isEscalated).length;

  return (
    <div className="space-y-3 w-full">
      {/* Escalation Alert if active */}
      {escalatedCount > 0 && (
        <div className="flex items-center justify-end">
          <Badge variant="destructive" className="flex items-center gap-1 text-xs py-1">
            <ShieldAlert className="w-3.5 h-3.5" />
            {escalatedCount} Escalated to Team Lead
          </Badge>
        </div>
      )}

      {/* Filter Tabs Strip */}
      <div className="flex items-center justify-between border-b border-zinc-200 dark:border-zinc-800 pb-2 text-xs font-semibold">
        <div className="flex items-center gap-2">
          <button
            onClick={() => setActiveFilter('all')}
            className={`px-3 py-1.5 rounded-md transition-colors ${
              activeFilter === 'all'
                ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900'
                : 'text-zinc-600 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800'
            }`}
          >
            All Follow-ups ({followUpsList.length})
          </button>
          <button
            onClick={() => setActiveFilter('overdue')}
            className={`px-3 py-1.5 rounded-md transition-colors flex items-center gap-1.5 ${
              activeFilter === 'overdue'
                ? 'bg-red-600 text-white'
                : 'text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40'
            }`}
          >
            <AlertTriangle className="w-3.5 h-3.5" />
            Overdue SLA ({overdueCount})
          </button>
          <button
            onClick={() => setActiveFilter('today')}
            className={`px-3 py-1.5 rounded-md transition-colors ${
              activeFilter === 'today'
                ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900'
                : 'text-zinc-600 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800'
            }`}
          >
            Due Today ({followUpsList.length - overdueCount})
          </button>
        </div>

        <div className="flex items-center gap-3">
          {uniqueAssignees.length > 1 && currentUserRole !== 'caller' && (
            <select
              value={assigneeFilter}
              onChange={(e) => setAssigneeFilter(e.target.value)}
              className="h-7 px-2 text-xs rounded border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 font-medium"
            >
              <option value="all">All Assignees</option>
              {uniqueAssignees.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>
          )}

          <span className="text-zinc-400 font-mono text-[11px] hidden sm:inline">
            SLA Threshold: 4 Hours Max Overdue
          </span>
        </div>
      </div>

      {/* Follow-up Cards Grid */}
      <div className="space-y-3">
        {filtered.length === 0 ? (
          <Card className="text-center py-12">
            <CardContent className="space-y-2">
              <CheckCircle2 className="w-8 h-8 text-emerald-500 mx-auto" />
              <h3 className="text-sm font-bold text-zinc-800 dark:text-zinc-200">
                No Follow-ups in This View!
              </h3>
              <p className="text-xs text-zinc-500">
                All scheduled outreach tasks are up to date and within SLA limits.
              </p>
            </CardContent>
          </Card>
        ) : (
          filtered.map((item) => (
            <Card
              key={item.id}
              className={`transition-all ${
                item.isEscalated
                  ? 'border-red-400 dark:border-red-900 bg-red-50/20 dark:bg-red-950/10 shadow-xs'
                  : item.isOverdue
                  ? 'border-amber-300 dark:border-amber-800/80 bg-amber-50/20'
                  : ''
              }`}
            >
              <CardContent className="p-4 flex flex-col md:flex-row md:items-center justify-between gap-4 text-xs">
                {/* Left: Contact & Purpose Details */}
                <div className="space-y-1.5 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      href={`/contacts/${item.contactId}`}
                      className="font-bold text-sm text-zinc-900 dark:text-zinc-100 hover:text-blue-600 transition-colors"
                    >
                      {item.contactFirstName} {item.contactLastName}
                    </Link>
                    <span className="font-mono text-zinc-600 dark:text-zinc-300 text-xs">
                      {item.contactPhone}
                    </span>
                    <Badge variant="outline" className="capitalize">
                      {item.channel}
                    </Badge>

                    {/* Escalation Alerts */}
                    {item.isEscalated && (
                      <Badge variant="destructive" className="animate-pulse">
                        ESCALATED TO TEAM LEAD ({item.overdueHours}h Overdue)
                      </Badge>
                    )}
                    {item.isExcessiveReschedule && (
                      <Badge variant="warning">
                        FLAGGED: {item.rescheduleCount} Reschedules
                      </Badge>
                    )}
                  </div>

                  <div className="text-zinc-800 dark:text-zinc-200 font-medium">
                    {item.purpose}
                  </div>

                  {item.notes && (
                    <p className="text-[11px] text-zinc-500 line-clamp-1">
                      Note: {item.notes}
                    </p>
                  )}

                  <div className="flex items-center gap-4 text-[11px] text-zinc-400 pt-1">
                    <span className="flex items-center gap-1">
                      <Clock className="w-3 h-3 text-zinc-400" />
                      Due: <strong className="text-zinc-700 dark:text-zinc-300">{formatDate(item.dueAt)}</strong>
                    </span>
                    <span className="flex items-center gap-1">
                      <User className="w-3 h-3 text-zinc-400" />
                      Assignee: {item.assigneeFirstName} {item.assigneeLastName}
                    </span>
                  </div>
                </div>

                {/* Right: Actions */}
                <div className="flex items-center gap-2 shrink-0">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setRescheduleTarget(item)}
                    className="h-8 text-xs flex items-center gap-1"
                  >
                    <RotateCcw className="w-3 h-3" />
                    Reschedule
                  </Button>

                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => handleMarkComplete(item.id)}
                    className="h-8 text-xs text-emerald-700 dark:text-emerald-400 border-emerald-300 dark:border-emerald-800 hover:bg-emerald-50 dark:hover:bg-emerald-950/40"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5 mr-1" />
                    Mark Done
                  </Button>

                  <Link href="/calling">
                    <Button
                      size="sm"
                      className="h-8 bg-emerald-600 hover:bg-emerald-700 text-white text-xs flex items-center gap-1"
                    >
                      <PhoneCall className="w-3 h-3" />
                      Dial Now
                    </Button>
                  </Link>
                </div>
              </CardContent>
            </Card>
          ))
        )}
      </div>

      {/* Reschedule Modal */}
      {rescheduleTarget && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl max-w-md w-full p-6 space-y-4 shadow-2xl">
            <h3 className="text-sm font-bold text-zinc-900 dark:text-zinc-50">
              Reschedule Follow-up for {rescheduleTarget.contactFirstName} {rescheduleTarget.contactLastName}
            </h3>

            <form onSubmit={handleRescheduleSubmit} className="space-y-3.5 text-xs">
              <div>
                <label className="block text-zinc-700 dark:text-zinc-300 font-medium mb-1">
                  New Due Date & Time *
                </label>
                <input
                  type="datetime-local"
                  required
                  value={newDueDate}
                  onChange={(e) => setNewDueDate(e.target.value)}
                  className="w-full px-3 py-1.5 rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 outline-none focus:ring-1 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-zinc-700 dark:text-zinc-300 font-medium mb-1">
                  Reason for Rescheduling *
                </label>
                <textarea
                  rows={2}
                  required
                  placeholder="e.g. Customer requested call back post 4 PM..."
                  value={rescheduleReason}
                  onChange={(e) => setRescheduleReason(e.target.value)}
                  className="w-full p-2 rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 outline-none focus:ring-1 focus:ring-blue-500 resize-none"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-zinc-100 dark:border-zinc-800">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setRescheduleTarget(null)}
                >
                  Cancel
                </Button>
                <Button type="submit" size="sm" disabled={isPending} className="bg-blue-600 hover:bg-blue-700 text-white">
                  Save Rescheduled Follow-up
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
