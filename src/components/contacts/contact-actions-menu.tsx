'use client';

import { useState, useTransition } from 'react';
import { MoreVertical, UserCog, UserX, Trash2, X, Check, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuItem, DropdownMenuSeparator } from '@/components/ui/dropdown-menu';
import { UserRole, hasPermission } from '@/lib/auth/roles';
import {
  reassignContactsAction,
  unassignContactsAction,
  deleteContactsAction,
  getContactsActiveActivitySummary,
} from '@/app/actions/contact-actions';

export interface ContactActionsMenuProps {
  contactId: string;
  contactName: string;
  ownerId?: string | null;
  callers: Array<{ id: string; name: string }>;
  currentUserRole: UserRole;
  align?: 'left' | 'right';
  onAssigned?: (newOwnerId?: string | null) => void;
  onDeleted?: (contactId: string) => void;
}

export function ContactActionsMenu({
  contactId,
  contactName,
  ownerId,
  callers,
  currentUserRole,
  align = 'right',
  onAssigned,
  onDeleted,
}: ContactActionsMenuProps) {
  const [isPending, startTransition] = useTransition();
  const [assignModalOpen, setAssignModalOpen] = useState(false);

  const canAssign = hasPermission(currentUserRole, 'assign_contacts');
  const canDelete = hasPermission(currentUserRole, 'delete_contacts');

  if (!canAssign && !canDelete) return null;

  const handleUnassign = () => {
    if (!confirm(`Unassign ${contactName} from their current owner?`)) return;
    startTransition(async () => {
      const res = await unassignContactsAction([contactId], 'Unassigned via contact actions menu');
      if (res.success) {
        onAssigned?.(null);
      } else {
        alert(res.error || 'Failed to unassign contact');
      }
    });
  };

  const handleDelete = async () => {
    const summary = await getContactsActiveActivitySummary([contactId]);
    const parts: string[] = [];
    if (summary.pendingFollowUps > 0) {
      parts.push(`${summary.pendingFollowUps} pending follow-up${summary.pendingFollowUps > 1 ? 's' : ''}`);
    }
    if (summary.inFlightMessages > 0) {
      parts.push(`${summary.inFlightMessages} in-flight message${summary.inFlightMessages > 1 ? 's' : ''}`);
    }
    const warning = parts.length > 0
      ? `Warning: ${contactName} has ${parts.join(' and ')}. Deleting will not cancel these.\n\n`
      : '';

    if (!confirm(`${warning}Delete ${contactName}? This removes them from all lists (recoverable by an admin).`)) {
      return;
    }

    startTransition(async () => {
      const res = await deleteContactsAction([contactId], 'Deleted via contact actions menu');
      if (res.success) {
        onDeleted?.(contactId);
      } else {
        alert(res.error || 'Failed to delete contact');
      }
    });
  };

  return (
    <>
      <DropdownMenu
        align={align}
        trigger={
          <button
            type="button"
            disabled={isPending}
            className="p-1.5 rounded-md text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors disabled:opacity-50"
            title="More actions"
          >
            {isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <MoreVertical className="w-4 h-4" />}
          </button>
        }
      >
        {canAssign && (
          <DropdownMenuItem icon={<UserCog className="w-3.5 h-3.5" />} onClick={() => setAssignModalOpen(true)}>
            {ownerId ? 'Reassign to...' : 'Assign to...'}
          </DropdownMenuItem>
        )}
        {canAssign && (
          <DropdownMenuItem
            icon={<UserX className="w-3.5 h-3.5" />}
            onClick={handleUnassign}
            disabled={!ownerId}
          >
            Unassign
          </DropdownMenuItem>
        )}
        {canAssign && canDelete && <DropdownMenuSeparator />}
        {canDelete && (
          <DropdownMenuItem icon={<Trash2 className="w-3.5 h-3.5" />} destructive onClick={handleDelete}>
            Delete Contact
          </DropdownMenuItem>
        )}
      </DropdownMenu>

      {assignModalOpen && (
        <AssignContactModal
          contactId={contactId}
          contactName={contactName}
          callers={callers}
          onClose={() => setAssignModalOpen(false)}
          onAssigned={(assignedId) => {
            setAssignModalOpen(false);
            onAssigned?.(assignedId);
          }}
        />
      )}
    </>
  );
}

interface AssignContactModalProps {
  contactId: string;
  contactName: string;
  callers: Array<{ id: string; name: string }>;
  onClose: () => void;
  onAssigned: (newOwnerId: string) => void;
}

function AssignContactModal({ contactId, contactName, callers, onClose, onAssigned }: AssignContactModalProps) {
  const [selectedOwnerId, setSelectedOwnerId] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleAssign = async () => {
    if (!selectedOwnerId) return;
    setIsSaving(true);
    setError(null);
    try {
      await reassignContactsAction([contactId], selectedOwnerId, 'Assigned via contact actions menu');
      onAssigned(selectedOwnerId);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to assign contact');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs animate-in fade-in duration-150"
      onClick={onClose}
    >
      <div
        className="w-full max-w-sm bg-white dark:bg-zinc-900 rounded-xl shadow-2xl border border-zinc-200 dark:border-zinc-800 overflow-hidden animate-in zoom-in-95 duration-150"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-4 border-b border-zinc-200 dark:border-zinc-800 bg-zinc-50/80 dark:bg-zinc-900/80 flex items-start justify-between">
          <div>
            <h2 className="text-sm font-bold text-zinc-900 dark:text-zinc-100 flex items-center gap-1.5">
              <UserCog className="w-4 h-4 text-blue-600" />
              Assign Contact
            </h2>
            <p className="text-xs text-zinc-500 mt-0.5">{contactName}</p>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-md text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-3 text-xs">
          {error && (
            <div className="p-2.5 rounded bg-red-50 text-red-700 border border-red-200 text-xs">{error}</div>
          )}

          <label className="text-[11px] font-bold text-zinc-700 dark:text-zinc-300 uppercase tracking-wider block">
            Assign to Team Member
          </label>
          <select
            value={selectedOwnerId}
            onChange={(e) => setSelectedOwnerId(e.target.value)}
            className="w-full h-8 px-2 text-xs rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100"
          >
            <option value="" disabled>
              Select team member
            </option>
            {callers.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>

        <div className="p-3 border-t border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900/80 flex items-center justify-end gap-2">
          <Button type="button" variant="outline" size="sm" onClick={onClose} className="h-8 text-xs" disabled={isSaving}>
            Cancel
          </Button>
          <Button
            type="button"
            size="sm"
            onClick={handleAssign}
            disabled={isSaving || !selectedOwnerId}
            className="h-8 bg-blue-600 hover:bg-blue-700 text-white text-xs flex items-center gap-1.5"
          >
            {isSaving ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                Assigning...
              </>
            ) : (
              <>
                <Check className="w-3.5 h-3.5" />
                Assign
              </>
            )}
          </Button>
        </div>
      </div>
    </div>
  );
}
