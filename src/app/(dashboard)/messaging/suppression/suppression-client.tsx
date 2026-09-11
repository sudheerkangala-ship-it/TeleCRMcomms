'use client';

import { useState, useTransition } from 'react';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  ShieldAlert,
  ShieldCheck,
  Plus,
  Search,
  Trash2,
  AlertTriangle,
  Lock,
  PhoneCall,
  Mail,
  Filter,
} from 'lucide-react';
import { SuppressionItem } from '@/lib/messaging/types';
import { formatDate } from '@/lib/utils';
import { addToSuppressionAction, removeFromSuppressionAction } from '@/app/actions/messaging-actions';
import { UserRole } from '@/lib/auth/roles';

interface SuppressionClientProps {
  initialSuppression: SuppressionItem[];
  currentUserRole: UserRole;
}

export function SuppressionClient({
  initialSuppression,
  currentUserRole,
}: SuppressionClientProps) {
  const [items, setItems] = useState<SuppressionItem[]>(initialSuppression);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterReason, setFilterReason] = useState<string>('all');
  const [showAddModal, setShowAddModal] = useState(false);

  // Form state
  const [newValue, setNewValue] = useState('');
  const [newChannel, setNewChannel] = useState<'all' | 'sms' | 'whatsapp' | 'email' | 'voice'>('all');
  const [newReason, setNewReason] = useState<'dnd_registry' | 'user_opt_out' | 'bounce_hard' | 'complaint' | 'manual'>('manual');
  const [formError, setFormError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const canManage = currentUserRole === 'admin' || currentUserRole === 'manager';

  const filtered = items.filter((item) => {
    if (filterReason !== 'all' && item.reason !== filterReason) return false;
    if (searchQuery.trim()) {
      return item.value.toLowerCase().includes(searchQuery.toLowerCase());
    }
    return true;
  });

  const handleAddSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!newValue.trim()) {
      setFormError('Phone number or email is required.');
      return;
    }

    startTransition(async () => {
      try {
        await addToSuppressionAction({
          value: newValue.trim(),
          channel: newChannel,
          reason: newReason,
        });

        const newItem: SuppressionItem = {
          id: `sup-${Date.now()}`,
          value: newValue.trim(),
          channel: newChannel,
          reason: newReason,
          addedAt: new Date(),
        };

        setItems([newItem, ...items]);
        setShowAddModal(false);
        setNewValue('');
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : 'Failed to add suppression';
        setFormError(msg);
      }
    });
  };

  const handleRemove = (id: string, value: string) => {
    if (!confirm(`Are you sure you want to remove ${value} from the suppression list?`)) return;

    startTransition(async () => {
      try {
        await removeFromSuppressionAction(id);
        setItems(items.filter((i) => i.id !== id));
      } catch (err: unknown) {
        alert(err instanceof Error ? err.message : 'Failed to unblock');
      }
    });
  };

  const getReasonBadge = (reason: string) => {
    switch (reason) {
      case 'dnd_registry':
        return (
          <Badge variant="outline" className="bg-red-50 text-red-700 border-red-300 dark:bg-red-950/40 dark:text-red-400 font-mono text-[10px]">
            TRAI DND Registry
          </Badge>
        );
      case 'user_opt_out':
        return (
          <Badge variant="outline" className="bg-amber-50 text-amber-700 border-amber-300 dark:bg-amber-950/40 dark:text-amber-400 font-mono text-[10px]">
            User Opt-Out (STOP)
          </Badge>
        );
      case 'bounce_hard':
        return (
          <Badge variant="outline" className="bg-purple-50 text-purple-700 border-purple-300 dark:bg-purple-950/40 dark:text-purple-400 font-mono text-[10px]">
            Permanent Hard Bounce
          </Badge>
        );
      case 'complaint':
        return (
          <Badge variant="outline" className="bg-rose-50 text-rose-700 border-rose-300 dark:bg-rose-950/40 dark:text-rose-400 font-mono text-[10px]">
            Spam Complaint
          </Badge>
        );
      default:
        return (
          <Badge variant="outline" className="bg-zinc-100 text-zinc-700 border-zinc-300 dark:bg-zinc-800 dark:text-zinc-300 font-mono text-[10px]">
            Manual Supervisory Block
          </Badge>
        );
    }
  };

  return (
    <div className="w-full space-y-3">
      {/* Header Controls */}
      <div className="flex items-center justify-between gap-2.5">
        <Badge variant="outline" className="text-[10px] uppercase font-mono tracking-wider bg-red-50 text-red-700 dark:bg-red-950/40 dark:text-red-400 border-red-300 dark:border-red-800">
          TRAI NCPR Strict Mode
        </Badge>

        <div className="flex items-center gap-2">
          {canManage && (
            <Button
              size="sm"
              onClick={() => setShowAddModal(true)}
              className="h-8 text-xs gap-1.5"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Suppressed Destination
            </Button>
          )}
        </div>
      </div>

      {/* DND Policy Card */}
      <div className="p-3.5 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900/50 flex flex-col md:flex-row items-start md:items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-2.5">
          <Lock className="h-4 w-4 text-zinc-500 shrink-0" />
          <span className="text-zinc-700 dark:text-zinc-300">
            <strong>Regulatory Standard:</strong> Outbound dialers and SMS broadcasters automatically query this table before dispatch. Any match aborts communication immediately with zero carrier charges.
          </span>
        </div>
        <div className="font-mono text-zinc-500 text-[11px]">
          Total Suppressed: <strong>{items.length}</strong>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-col sm:flex-row gap-3 items-center justify-between bg-zinc-50 dark:bg-zinc-900/50 p-3 rounded-lg border border-zinc-200 dark:border-zinc-800">
        <div className="relative w-full sm:w-80">
          <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-zinc-400" />
          <input
            type="text"
            placeholder="Search by phone number or email..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-8 pr-3 py-1.5 text-xs bg-white dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-md focus:outline-none focus:ring-1 focus:ring-primary font-mono"
          />
        </div>

        <div className="flex items-center gap-1.5 w-full sm:w-auto">
          {[
            { id: 'all', label: 'All' },
            { id: 'dnd_registry', label: 'DND' },
            { id: 'user_opt_out', label: 'Opt-Out' },
            { id: 'bounce_hard', label: 'Bounces' },
            { id: 'manual', label: 'Manual' },
          ].map((tab) => (
            <Button
              key={tab.id}
              variant={filterReason === tab.id ? 'default' : 'outline'}
              size="sm"
              onClick={() => setFilterReason(tab.id)}
              className="h-7 text-xs"
            >
              {tab.label}
            </Button>
          ))}
        </div>
      </div>

      {/* Suppression Records Table */}
      <Card className="border-zinc-200 dark:border-zinc-800 shadow-sm">
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left border-collapse">
              <thead>
                <tr className="border-b border-zinc-200 dark:border-zinc-800 bg-zinc-50/75 dark:bg-zinc-900/50 text-zinc-500 font-mono uppercase text-[10px]">
                  <th className="py-2.5 px-4">Destination (Phone / Email)</th>
                  <th className="py-2.5 px-4">Blocked Channel</th>
                  <th className="py-2.5 px-4">Suppression Reason</th>
                  <th className="py-2.5 px-4">Added Date</th>
                  <th className="py-2.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                {filtered.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-12 text-center text-zinc-500">
                      No destinations found on the suppression list.
                    </td>
                  </tr>
                ) : (
                  filtered.map((item) => (
                    <tr
                      key={item.id}
                      className="hover:bg-zinc-50/50 dark:hover:bg-zinc-900/30 transition-colors"
                    >
                      <td className="py-3 px-4 font-mono font-medium text-zinc-900 dark:text-zinc-100 flex items-center gap-2">
                        {item.value.includes('@') ? (
                          <Mail className="h-3.5 w-3.5 text-zinc-400" />
                        ) : (
                          <PhoneCall className="h-3.5 w-3.5 text-zinc-400" />
                        )}
                        <span>{item.value}</span>
                      </td>

                      <td className="py-3 px-4 uppercase font-mono text-[11px] text-zinc-700 dark:text-zinc-300">
                        {item.channel}
                      </td>

                      <td className="py-3 px-4">
                        {getReasonBadge(item.reason)}
                      </td>

                      <td className="py-3 px-4 text-zinc-500 font-mono text-[11px]">
                        {formatDate(item.addedAt)}
                      </td>

                      <td className="py-3 px-4 text-right">
                        {canManage && (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleRemove(item.id, item.value)}
                            className="h-7 px-2 text-red-600 hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-950/40 text-[11px] gap-1"
                          >
                            <Trash2 className="h-3 w-3" />
                            Unblock
                          </Button>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* Add Suppression Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-in fade-in duration-200">
          <Card className="w-full max-w-md border-zinc-200 dark:border-zinc-800 shadow-2xl">
            <CardHeader className="pb-3 border-b border-zinc-200 dark:border-zinc-800">
              <CardTitle className="text-base font-semibold">Add Destination to Suppression List</CardTitle>
              <CardDescription className="text-xs">
                Immediately blocks all outbound attempts to this phone number or email address.
              </CardDescription>
            </CardHeader>
            <form onSubmit={handleAddSubmit}>
              <CardContent className="space-y-3 pt-4 text-xs">
                {formError && (
                  <div className="p-2 bg-red-50 border border-red-200 rounded text-red-700 text-xs">
                    {formError}
                  </div>
                )}

                <div>
                  <label className="font-semibold text-zinc-700 dark:text-zinc-300 block mb-1">
                    Destination (Phone or Email) *
                  </label>
                  <input
                    type="text"
                    value={newValue}
                    onChange={(e) => setNewValue(e.target.value)}
                    placeholder="+919820011223 or info@b2b.in"
                    className="w-full p-2 text-xs font-mono bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-md"
                  />
                </div>

                <div>
                  <label className="font-semibold text-zinc-700 dark:text-zinc-300 block mb-1">
                    Channel Scope *
                  </label>
                  <select
                    value={newChannel}
                    onChange={(e) => setNewChannel(e.target.value as any)}
                    className="w-full p-2 text-xs bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-md"
                  >
                    <option value="all">All Channels (Complete Block)</option>
                    <option value="sms">SMS Only</option>
                    <option value="whatsapp">WhatsApp Only</option>
                    <option value="email">Email Only</option>
                    <option value="voice">Voice Calling Only</option>
                  </select>
                </div>

                <div>
                  <label className="font-semibold text-zinc-700 dark:text-zinc-300 block mb-1">
                    Suppression Reason *
                  </label>
                  <select
                    value={newReason}
                    onChange={(e) => setNewReason(e.target.value as any)}
                    className="w-full p-2 text-xs bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-md"
                  >
                    <option value="manual">Manual Supervisory Block</option>
                    <option value="dnd_registry">National DND Registry Match</option>
                    <option value="user_opt_out">User Opt-Out (STOP / Unsubscribe)</option>
                    <option value="bounce_hard">Permanent Hard Bounce</option>
                    <option value="complaint">Spam / Abuse Complaint</option>
                  </select>
                </div>
              </CardContent>

              <div className="flex items-center justify-end gap-2 p-4 border-t border-zinc-200 dark:border-zinc-800 bg-zinc-50/50 dark:bg-zinc-900/30">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setShowAddModal(false)}
                  className="h-8 text-xs"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  size="sm"
                  disabled={isPending}
                  className="h-8 text-xs bg-red-600 hover:bg-red-700 text-white"
                >
                  {isPending ? 'Blocking...' : 'Block Destination'}
                </Button>
              </div>
            </form>
          </Card>
        </div>
      )}
    </div>
  );
}
