'use client';

import React, { useState, useTransition } from 'react';
import {
  PhoneCall,
  MessageSquare,
  FileText,
  RefreshCw,
  Calendar,
  Send,
  Loader2,
  Clock,
  User,
  ShieldCheck,
  Tag,
  ArrowRight,
  Play,
  CheckCheck,
  Check,
  AlertCircle,
  Sparkles,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { formatDate } from '@/lib/utils';
import { formatCallDuration } from '@/lib/calling/rules';
import { UnifiedHistoryItem, addContactRemarkAction } from '@/app/actions/contact-actions';

interface ContactHistoryFeedProps {
  contactId: string;
  initialTimeline?: UnifiedHistoryItem[];
  currentUserRole?: string;
  className?: string;
  onRemarkAdded?: (remark: UnifiedHistoryItem) => void;
}

type FilterType = 'all' | 'calls' | 'messages' | 'internal_changes' | 'remarks';

const REMARK_CATEGORIES = [
  { id: 'General', label: 'General', emoji: '📝' },
  { id: 'Procurement Intel', label: 'Procurement Intel', emoji: '📦' },
  { id: 'Terms/Credit', label: 'Terms & Credit', emoji: '💳' },
  { id: 'Objection', label: 'Objection', emoji: '⚠️' },
  { id: 'Callback', label: 'Callback Request', emoji: '⏰' },
];

export function ContactHistoryFeed({
  contactId,
  initialTimeline = [],
  currentUserRole,
  className = '',
  onRemarkAdded,
}: ContactHistoryFeedProps) {
  const [timeline, setTimeline] = useState<UnifiedHistoryItem[]>(initialTimeline);
  const [activeFilter, setActiveFilter] = useState<FilterType>('all');
  const [newRemark, setNewRemark] = useState('');
  const [category, setCategory] = useState('General');
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  // Compute category counts
  const counts = {
    all: timeline.length,
    calls: timeline.filter((i) => i.type === 'call').length,
    messages: timeline.filter((i) => i.type === 'message').length,
    internal_changes: timeline.filter((i) => i.type === 'internal_change').length,
    remarks: timeline.filter((i) => i.type === 'remark').length,
  };

  // Filter items
  const filteredTimeline = timeline.filter((item) => {
    if (activeFilter === 'all') return true;
    if (activeFilter === 'calls') return item.type === 'call';
    if (activeFilter === 'messages') return item.type === 'message';
    if (activeFilter === 'internal_changes') return item.type === 'internal_change';
    if (activeFilter === 'remarks') return item.type === 'remark';
    return true;
  });

  const handlePostRemark = () => {
    if (!newRemark.trim() || isPending) return;
    setError(null);

    startTransition(async () => {
      try {
        const res = await addContactRemarkAction({
          contactId,
          remark: newRemark.trim(),
          category,
        });

        if (res.success && res.item) {
          const createdItem: UnifiedHistoryItem = {
            id: res.item.id,
            type: 'remark',
            timestamp: new Date(res.item.timestamp),
            actorName: res.item.actorName,
            actorRole: res.item.actorRole,
            title: res.item.title,
            description: res.item.description,
            category: res.item.category,
          };

          setTimeline((prev) => [createdItem, ...prev]);
          setNewRemark('');
          if (onRemarkAdded) onRemarkAdded(createdItem);
        }
      } catch (err: any) {
        console.error('Failed to post remark:', err);
        setError(err?.message || 'Failed to post remark. Please try again.');
      }
    });
  };

  return (
    <div className={`space-y-4 font-sans ${className}`}>
      {/* 1. Quick "Add Remark" Composer */}
      <div className="p-3 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-900/60 space-y-2.5 transition-all">
        <div className="flex items-center justify-between">
          <label className="text-xs font-semibold text-zinc-900 dark:text-zinc-100 flex items-center gap-1.5">
            <FileText className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
            Add Internal Remark or Note
          </label>
          <span className="text-[10px] text-zinc-400">
            Visible internally to all telecallers & managers
          </span>
        </div>

        <textarea
          rows={2}
          value={newRemark}
          onChange={(e) => setNewRemark(e.target.value)}
          placeholder="Log key discussion points, payment terms, procurement requirements, or call observations..."
          className="w-full p-2.5 text-xs rounded-md border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 focus:outline-none focus:ring-1 focus:ring-blue-500 resize-none transition-shadow"
          disabled={isPending}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
              e.preventDefault();
              handlePostRemark();
            }
          }}
        />

        {error && (
          <div className="p-2 rounded bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300 border border-red-200 dark:border-red-900 text-xs flex items-center gap-1.5">
            <AlertCircle className="w-3.5 h-3.5 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
          {/* Category Selector Chips */}
          <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
            <span className="text-[10px] text-zinc-400 uppercase font-bold mr-1">Tag:</span>
            {REMARK_CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setCategory(cat.id)}
                className={`px-2 py-0.5 rounded-full text-[10px] font-medium transition-colors border ${
                  category === cat.id
                    ? 'border-amber-500 bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-200 font-semibold shadow-xs'
                    : 'border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400 hover:border-zinc-300 dark:hover:border-zinc-600'
                }`}
              >
                <span className="mr-1">{cat.emoji}</span>
                {cat.label}
              </button>
            ))}
          </div>

          <Button
            size="sm"
            onClick={handlePostRemark}
            disabled={!newRemark.trim() || isPending}
            className="h-7 px-3 text-xs bg-amber-600 hover:bg-amber-700 text-white flex items-center gap-1 shadow-xs ml-auto"
          >
            {isPending ? (
              <>
                <Loader2 className="w-3 h-3 animate-spin" />
                Posting...
              </>
            ) : (
              <>
                <Send className="w-3 h-3" />
                Post Remark
              </>
            )}
          </Button>
        </div>
      </div>

      {/* 2. Filter Pills Bar */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1 border-b border-zinc-100 dark:border-zinc-800">
        {[
          { id: 'all', label: 'All History', count: counts.all },
          { id: 'calls', label: 'Calls', count: counts.calls },
          { id: 'messages', label: 'Messages', count: counts.messages },
          { id: 'internal_changes', label: 'Internal Changes', count: counts.internal_changes },
          { id: 'remarks', label: 'Remarks', count: counts.remarks },
        ].map((f) => {
          const isActive = activeFilter === f.id;
          return (
            <button
              key={f.id}
              type="button"
              onClick={() => setActiveFilter(f.id as FilterType)}
              className={`px-2.5 py-1 rounded-md text-xs font-medium transition-all flex items-center gap-1.5 whitespace-nowrap ${
                isActive
                  ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 shadow-xs font-semibold'
                  : 'bg-zinc-100 dark:bg-zinc-800/80 text-zinc-600 dark:text-zinc-400 hover:bg-zinc-200 dark:hover:bg-zinc-700 hover:text-zinc-900 dark:hover:text-zinc-200'
              }`}
            >
              <span>{f.label}</span>
              <span
                className={`text-[10px] px-1.5 py-0.2 rounded-full font-mono ${
                  isActive
                    ? 'bg-zinc-700 dark:bg-zinc-300 text-white dark:text-zinc-900'
                    : 'bg-zinc-200 dark:bg-zinc-700 text-zinc-600 dark:text-zinc-300'
                }`}
              >
                {f.count}
              </span>
            </button>
          );
        })}
      </div>

      {/* 3. Chronological Vertical Feed */}
      <div className="space-y-3">
        {filteredTimeline.length === 0 ? (
          <div className="py-10 text-center text-xs text-zinc-400 space-y-1">
            <p className="font-medium text-zinc-600 dark:text-zinc-300">
              No entries match the selected filter.
            </p>
            <p className="text-[11px]">
              Switch back to &quot;All History&quot; or post an internal remark above.
            </p>
          </div>
        ) : (
          <div className="relative pl-6 space-y-3.5 before:absolute before:left-2.5 before:top-2 before:bottom-2 before:w-0.5 before:bg-zinc-200 dark:before:bg-zinc-800">
            {filteredTimeline.map((item) => (
              <TimelineEventCard key={item.id} item={item} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Individual Timeline Event Item Card
// ---------------------------------------------------------------------------
function TimelineEventCard({ item }: { item: UnifiedHistoryItem }) {
  if (item.type === 'call') {
    const isConnected = item.status === 'connected';
    return (
      <div className="relative group text-xs">
        {/* Event Node Bullet */}
        <span
          className={`absolute -left-6 top-1.5 w-3.5 h-3.5 rounded-full ring-4 ring-white dark:ring-zinc-900 flex items-center justify-center text-[8px] text-white shadow-xs ${
            isConnected ? 'bg-emerald-600' : 'bg-amber-600'
          }`}
        >
          <PhoneCall className="w-2 h-2" />
        </span>

        <div className="p-3 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 space-y-1.5 shadow-xs hover:border-zinc-300 dark:hover:border-zinc-700 transition-colors">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="font-semibold text-zinc-900 dark:text-zinc-100">
                {item.title}
              </span>
              <Badge
                variant={isConnected ? 'success' : 'secondary'}
                className="text-[10px] capitalize px-1.5 py-0"
              >
                {item.status}
              </Badge>
              {item.category && (
                <span className="text-[10px] px-1.5 py-0.5 rounded bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300 font-medium">
                  {item.category}
                </span>
              )}
            </div>
            <span className="text-[11px] font-mono text-zinc-400 shrink-0">
              {formatDate(item.timestamp)}
            </span>
          </div>

          <div className="flex items-center gap-3 text-[11px] text-zinc-500 font-mono">
            {item.actorName && (
              <span className="flex items-center gap-1">
                <User className="w-3 h-3 text-zinc-400" />
                Caller: {item.actorName}
              </span>
            )}
            {item.durationSeconds !== undefined && (
              <span>Duration: {formatCallDuration(item.durationSeconds)}</span>
            )}
          </div>

          {item.description && (
            <div className="p-2 rounded bg-zinc-50 dark:bg-zinc-800/60 border-l-2 border-emerald-500 text-[11px] text-zinc-700 dark:text-zinc-300">
              {item.description}
            </div>
          )}

          {item.recordingUrl && (
            <div className="pt-1 flex items-center gap-2 text-[11px] text-blue-600 dark:text-blue-400">
              <a
                href={item.recordingUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 hover:underline"
              >
                <Play className="w-3 h-3" />
                Listen Call Recording
              </a>
            </div>
          )}
        </div>
      </div>
    );
  }

  if (item.type === 'message') {
    const isWhatsApp = item.channel === 'whatsapp';
    const isSms = item.channel === 'sms';
    const isEmail = item.channel === 'email';

    return (
      <div className="relative group text-xs">
        <span
          className={`absolute -left-6 top-1.5 w-3.5 h-3.5 rounded-full ring-4 ring-white dark:ring-zinc-900 flex items-center justify-center text-[8px] text-white shadow-xs ${
            isWhatsApp ? 'bg-emerald-600' : isEmail ? 'bg-purple-600' : 'bg-blue-600'
          }`}
        >
          <MessageSquare className="w-2 h-2" />
        </span>

        <div className="p-3 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 space-y-1.5 shadow-xs hover:border-zinc-300 dark:hover:border-zinc-700 transition-colors">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <Badge
                variant={isWhatsApp ? 'success' : isEmail ? 'purple' : 'blue'}
                className="text-[10px] uppercase font-bold px-1.5 py-0"
              >
                {item.channel}
              </Badge>
              <span className="font-semibold text-zinc-900 dark:text-zinc-100">
                {item.direction === 'inbound' ? 'Inbound Message' : 'Outbound Campaign/Direct'}
              </span>
              {item.status && (
                <span className="text-[10px] text-zinc-500 font-mono capitalize flex items-center gap-0.5">
                  <CheckCheck className="w-3 h-3 text-emerald-600 inline" />
                  {item.status}
                </span>
              )}
            </div>
            <span className="text-[11px] font-mono text-zinc-400 shrink-0">
              {formatDate(item.timestamp)}
            </span>
          </div>

          {item.description && (
            <div className="p-2.5 rounded bg-zinc-50 dark:bg-zinc-800/50 border border-zinc-100 dark:border-zinc-800 font-sans text-zinc-700 dark:text-zinc-300 text-[11px] leading-relaxed">
              {item.description}
            </div>
          )}
        </div>
      </div>
    );
  }

  if (item.type === 'remark') {
    return (
      <div className="relative group text-xs">
        <span className="absolute -left-6 top-1.5 w-3.5 h-3.5 rounded-full ring-4 ring-white dark:ring-zinc-900 flex items-center justify-center text-[8px] text-white bg-amber-500 shadow-xs">
          <FileText className="w-2 h-2" />
        </span>

        <div className="p-3 rounded-lg border border-amber-200/70 dark:border-amber-900/60 bg-amber-50/40 dark:bg-amber-950/20 space-y-1.5 shadow-xs hover:border-amber-300 dark:hover:border-amber-800 transition-colors">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="font-semibold text-amber-950 dark:text-amber-200 flex items-center gap-1">
                <FileText className="w-3 h-3 text-amber-600" />
                {item.title}
              </span>
              {item.category && (
                <span className="text-[10px] px-1.5 py-0.5 rounded-full font-semibold bg-amber-200/60 dark:bg-amber-900/60 text-amber-900 dark:text-amber-200">
                  {item.category}
                </span>
              )}
            </div>
            <span className="text-[11px] font-mono text-zinc-400 shrink-0">
              {formatDate(item.timestamp)}
            </span>
          </div>

          <div className="text-zinc-800 dark:text-zinc-200 text-xs leading-relaxed pt-0.5">
            {item.description}
          </div>

          <div className="flex items-center justify-between pt-1 border-t border-amber-200/40 dark:border-amber-900/40 text-[10px] text-zinc-500 dark:text-zinc-400">
            <span className="flex items-center gap-1 font-medium text-zinc-700 dark:text-zinc-300">
              <User className="w-3 h-3 text-amber-600" />
              Logged by {item.actorName || 'Staff'} {item.actorRole ? `(${item.actorRole})` : ''}
            </span>
          </div>
        </div>
      </div>
    );
  }

  if (item.type === 'internal_change') {
    // Render before / after diff pills if available
    const diffs: Array<{ key: string; from: any; to: any }> = [];
    if (item.afterData) {
      const keys = Object.keys(item.afterData);
      for (const k of keys) {
        if (['contactId', 'verifiedAt', 'verifiedBy', 'updatedAt'].includes(k)) continue;
        const beforeVal = item.beforeData ? (item.beforeData as any)[k] : undefined;
        const afterVal = (item.afterData as any)[k];
        if (beforeVal !== undefined || afterVal !== undefined) {
          diffs.push({ key: k, from: beforeVal, to: afterVal });
        }
      }
    }

    return (
      <div className="relative group text-xs">
        <span className="absolute -left-6 top-1.5 w-3.5 h-3.5 rounded-full ring-4 ring-white dark:ring-zinc-900 flex items-center justify-center text-[8px] text-white bg-indigo-600 shadow-xs">
          <RefreshCw className="w-2 h-2" />
        </span>

        <div className="p-3 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 space-y-1.5 shadow-xs hover:border-zinc-300 dark:hover:border-zinc-700 transition-colors">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="font-semibold text-zinc-900 dark:text-zinc-100 flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5 text-indigo-600" />
                {item.title}
              </span>
              {item.actorName && (
                <span className="text-[11px] text-zinc-500">
                  by <strong className="text-zinc-700 dark:text-zinc-300">{item.actorName}</strong>
                  {item.actorRole && ` (${item.actorRole})`}
                </span>
              )}
            </div>
            <span className="text-[11px] font-mono text-zinc-400 shrink-0">
              {formatDate(item.timestamp)}
            </span>
          </div>

          {diffs.length > 0 ? (
            <div className="space-y-1 pt-1">
              {diffs.map((d) => (
                <div
                  key={d.key}
                  className="flex flex-wrap items-center gap-1.5 text-[11px] p-1.5 rounded bg-zinc-50 dark:bg-zinc-800/60 border border-zinc-100 dark:border-zinc-800 font-mono"
                >
                  <span className="text-zinc-500 font-medium uppercase text-[10px] tracking-wider">
                    {d.key}:
                  </span>
                  {d.from !== undefined && (
                    <span className="line-through text-red-600 dark:text-red-400">
                      {String(d.from)}
                    </span>
                  )}
                  <ArrowRight className="w-3 h-3 text-zinc-400" />
                  <span className="font-bold text-emerald-700 dark:text-emerald-400">
                    {String(d.to)}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            item.description && (
              <p className="text-[11px] text-zinc-600 dark:text-zinc-400">
                {item.description}
              </p>
            )
          )}
        </div>
      </div>
    );
  }

  if (item.type === 'followup') {
    return (
      <div className="relative group text-xs">
        <span className="absolute -left-6 top-1.5 w-3.5 h-3.5 rounded-full ring-4 ring-white dark:ring-zinc-900 flex items-center justify-center text-[8px] text-white bg-purple-600 shadow-xs">
          <Calendar className="w-2 h-2" />
        </span>

        <div className="p-3 rounded-lg border border-purple-200/70 dark:border-purple-900/60 bg-purple-50/30 dark:bg-purple-950/20 space-y-1.5 shadow-xs hover:border-purple-300 dark:hover:border-purple-800 transition-colors">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <span className="font-semibold text-purple-950 dark:text-purple-200 flex items-center gap-1">
                <Calendar className="w-3 h-3 text-purple-600" />
                {item.title}
              </span>
              <Badge variant="purple" className="text-[10px] capitalize px-1.5 py-0">
                {item.status || 'Pending'}
              </Badge>
            </div>
            <span className="text-[11px] font-mono text-zinc-400 shrink-0">
              Due: {formatDate(item.timestamp)}
            </span>
          </div>

          <div className="flex items-center gap-3 text-[11px] text-zinc-500 font-mono">
            {item.actorName && <span>Assigned to: {item.actorName}</span>}
            {item.channel && <span className="capitalize">Channel: {item.channel}</span>}
          </div>

          {item.description && (
            <p className="text-[11px] text-zinc-700 dark:text-zinc-300">
              {item.description}
            </p>
          )}
        </div>
      </div>
    );
  }

  return null;
}
