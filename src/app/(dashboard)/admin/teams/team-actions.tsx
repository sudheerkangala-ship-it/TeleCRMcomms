'use client';

import { useState, useTransition } from 'react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Pencil,
  Trash2,
  Users,
  UserPlus,
  UserMinus,
  X,
  Loader2,
  AlertTriangle,
  CheckCircle2,
  Phone,
  Mail,
  Shield,
} from 'lucide-react';
import {
  updateTeam,
  deleteTeam,
  assignUserToTeam,
  removeUserFromTeam,
  updateUserTeamSettings,
} from '@/app/actions/user-actions';

interface TeamMember {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  role: string;
  phone?: string | null;
  isActive: boolean;
  roundRobinEnabled?: boolean;
  subQueue?: string | null;
  teamId?: string | null;
}

interface TeamActionsProps {
  team: {
    id: string;
    name: string;
    teamType: string;
    leadId: string | null;
    description: string | null;
  };
  members: TeamMember[];
  allUsers: TeamMember[];
}

export function TeamActions({ team, members, allUsers }: TeamActionsProps) {
  // Modal visibility states
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [isManageOpen, setIsManageOpen] = useState(false);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);

  // Async transitions
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Edit form state
  const [editName, setEditName] = useState(team.name);
  const [editTeamType, setEditTeamType] = useState(team.teamType || 'general');
  const [editLeadId, setEditLeadId] = useState(team.leadId || '');
  const [editDescription, setEditDescription] = useState(team.description || '');

  // Manage roster add caller state
  const [selectedUserIdToAdd, setSelectedUserIdToAdd] = useState('');

  // Eligible leads (team leads, managers, admins)
  const teamLeads = allUsers.filter(
    (u) => u.role === 'team_lead' || u.role === 'manager' || u.role === 'admin'
  );

  // Available callers who are not yet in this team
  const availableUsers = allUsers.filter((u) => u.teamId !== team.id);

  const isInternTeam = editTeamType === 'interns' || team.teamType === 'interns';

  const handleOpenEdit = () => {
    setError(null);
    setSuccessMsg(null);
    setEditName(team.name);
    setEditTeamType(team.teamType || 'general');
    setEditLeadId(team.leadId || '');
    setEditDescription(team.description || '');
    setIsEditOpen(true);
  };

  const handleEditSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    startTransition(async () => {
      const res = await updateTeam({
        id: team.id,
        name: editName.trim(),
        teamType: editTeamType,
        leadId: editLeadId || null,
        description: editDescription.trim() || null,
      });

      if (res.success) {
        setIsEditOpen(false);
      } else {
        setError(res.error || 'Failed to update calling team');
      }
    });
  };

  const handleDeleteSubmit = () => {
    setError(null);

    startTransition(async () => {
      const res = await deleteTeam(team.id);
      if (res.success) {
        setIsDeleteOpen(false);
      } else {
        setError(res.error || 'Failed to delete calling team');
      }
    });
  };

  const handleAddMember = () => {
    if (!selectedUserIdToAdd) return;
    setError(null);
    setSuccessMsg(null);

    startTransition(async () => {
      const res = await assignUserToTeam(team.id, selectedUserIdToAdd);
      if (res.success) {
        setSelectedUserIdToAdd('');
        setSuccessMsg('Member added to squad successfully');
        setTimeout(() => setSuccessMsg(null), 3000);
      } else {
        setError(res.error || 'Failed to add caller');
      }
    });
  };

  const handleRemoveMember = (userId: string) => {
    setError(null);
    setSuccessMsg(null);

    startTransition(async () => {
      const res = await removeUserFromTeam(userId);
      if (res.success) {
        setSuccessMsg('Caller removed from squad');
        setTimeout(() => setSuccessMsg(null), 3000);
      } else {
        setError(res.error || 'Failed to remove caller');
      }
    });
  };

  const handleToggleRoundRobin = (userId: string, currentStatus: boolean) => {
    startTransition(async () => {
      await updateUserTeamSettings(userId, {
        roundRobinEnabled: !currentStatus,
      });
    });
  };

  const handleSubQueueChange = (userId: string, newQueue: string) => {
    startTransition(async () => {
      await updateUserTeamSettings(userId, {
        subQueue: newQueue || null,
      });
    });
  };

  return (
    <>
      {/* Team Card Action Button Group */}
      <div className="flex items-center gap-1.5 shrink-0">
        <Button
          size="sm"
          variant="outline"
          onClick={() => {
            setError(null);
            setSuccessMsg(null);
            setIsManageOpen(true);
          }}
          className="h-7 px-2.5 text-xs text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/40 border-blue-200 dark:border-blue-900/60 flex items-center gap-1"
          title="Manage squad callers & roster"
        >
          <Users className="w-3 h-3" />
          <span>Manage</span>
        </Button>

        <Button
          size="sm"
          variant="outline"
          onClick={handleOpenEdit}
          className="h-7 px-2 text-xs text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 border-zinc-200 dark:border-zinc-700"
          title="Edit squad details"
        >
          <Pencil className="w-3 h-3" />
        </Button>

        <Button
          size="sm"
          variant="outline"
          onClick={() => {
            setError(null);
            setIsDeleteOpen(true);
          }}
          className="h-7 px-2 text-xs text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 border-red-200 dark:border-red-900/60"
          title="Delete calling squad"
        >
          <Trash2 className="w-3 h-3" />
        </Button>
      </div>

      {/* 1. EDIT TEAM MODAL */}
      {isEditOpen && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl max-w-md w-full shadow-2xl p-6 relative animate-in fade-in zoom-in-95 duration-150">
            <button
              onClick={() => setIsEditOpen(false)}
              className="absolute top-4 right-4 text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="mb-4">
              <div className="flex items-center gap-2">
                <div className="p-2 rounded-lg bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400">
                  <Pencil className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-zinc-900 dark:text-zinc-50">
                    Edit Calling Squad
                  </h3>
                  <p className="text-xs text-zinc-500 mt-0.5">
                    Update team parameters, routing type, and lead assignment.
                  </p>
                </div>
              </div>
            </div>

            {error && (
              <div className="mb-4 p-2.5 rounded bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-xs text-red-600 dark:text-red-400 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleEditSubmit} className="space-y-3.5 text-xs">
              <div>
                <label className="block text-zinc-700 dark:text-zinc-300 font-medium mb-1">
                  Squad Name *
                </label>
                <input
                  type="text"
                  required
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  placeholder="e.g. South India Heavy Machinery Squad"
                  className="w-full px-3 py-1.5 rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 focus:ring-1 focus:ring-blue-500 outline-none text-zinc-900 dark:text-zinc-100"
                />
              </div>

              <div>
                <label className="block text-zinc-700 dark:text-zinc-300 font-medium mb-1">
                  Team Category / Routing Type *
                </label>
                <select
                  value={editTeamType}
                  onChange={(e) => setEditTeamType(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 focus:ring-1 focus:ring-blue-500 outline-none text-zinc-900 dark:text-zinc-100"
                >
                  <option value="general">General Calling Squad</option>
                  <option value="buyers">Buyer Acquisition (Reshma&apos;s Team)</option>
                  <option value="sellers">Seller Quotations & Active Buyers (Govardhan&apos;s Team)</option>
                  <option value="interns">Intern Team (Subscription Upsell)</option>
                </select>
                <span className="text-[11px] text-zinc-400 mt-1 block">
                  Controls automated routing for buyer RFQs, seller quotas, or intern queues.
                </span>
              </div>

              <div>
                <label className="block text-zinc-700 dark:text-zinc-300 font-medium mb-1">
                  Designated Team Lead
                </label>
                <select
                  value={editLeadId}
                  onChange={(e) => setEditLeadId(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 focus:ring-1 focus:ring-blue-500 outline-none text-zinc-900 dark:text-zinc-100"
                >
                  <option value="">Unassigned</option>
                  {teamLeads.map((tl) => (
                    <option key={tl.id} value={tl.id}>
                      {tl.firstName} {tl.lastName} ({tl.role.replace('_', ' ')})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-zinc-700 dark:text-zinc-300 font-medium mb-1">
                  Operational Scope & Description
                </label>
                <textarea
                  rows={3}
                  value={editDescription}
                  onChange={(e) => setEditDescription(e.target.value)}
                  placeholder="Target geography, industries, or buyer/seller procurement categories..."
                  className="w-full px-3 py-1.5 rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 focus:ring-1 focus:ring-blue-500 outline-none resize-none text-zinc-900 dark:text-zinc-100"
                />
              </div>

              <div className="pt-2 flex justify-end gap-2 border-t border-zinc-100 dark:border-zinc-800">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setIsEditOpen(false)}
                  disabled={isPending}
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={isPending} className="bg-blue-600 hover:bg-blue-700 text-white">
                  {isPending ? (
                    <span className="flex items-center gap-1.5">
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      Saving...
                    </span>
                  ) : (
                    'Save Changes'
                  )}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 2. MANAGE SQUAD ROSTER MODAL */}
      {isManageOpen && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl max-w-2xl w-full shadow-2xl p-6 relative max-h-[90vh] flex flex-col animate-in fade-in zoom-in-95 duration-150">
            <button
              onClick={() => setIsManageOpen(false)}
              className="absolute top-4 right-4 text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200"
            >
              <X className="w-4 h-4" />
            </button>

            {/* Modal Header */}
            <div className="mb-4 pb-3 border-b border-zinc-200 dark:border-zinc-800">
              <div className="flex items-center justify-between pr-8">
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-base font-bold text-zinc-900 dark:text-zinc-50">
                      Manage Squad: {team.name}
                    </h3>
                    <Badge variant="navy">
                      {team.teamType === 'buyers'
                        ? 'Buyers'
                        : team.teamType === 'sellers'
                        ? 'Sellers'
                        : team.teamType === 'interns'
                        ? 'Interns'
                        : 'General'}
                    </Badge>
                  </div>
                  <p className="text-xs text-zinc-500 mt-0.5">
                    Assign tele-callers, configure individual Round-Robin eligibility, and manage queue routing.
                  </p>
                </div>
              </div>
            </div>

            {/* Notification messages */}
            {error && (
              <div className="mb-3 p-2 rounded bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-xs text-red-600 dark:text-red-400 flex items-center gap-2">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                <span>{error}</span>
              </div>
            )}
            {successMsg && (
              <div className="mb-3 p-2 rounded bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-900 text-xs text-emerald-600 dark:text-emerald-400 flex items-center gap-2">
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                <span>{successMsg}</span>
              </div>
            )}

            {/* Add Caller Section */}
            <div className="mb-4 p-3 rounded-lg bg-zinc-50 dark:bg-zinc-800/60 border border-zinc-200 dark:border-zinc-700">
              <div className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-2 flex items-center gap-1.5">
                <UserPlus className="w-3.5 h-3.5 text-blue-600" />
                <span>Add Caller to Squad</span>
              </div>
              <div className="flex items-center gap-2">
                <select
                  value={selectedUserIdToAdd}
                  onChange={(e) => setSelectedUserIdToAdd(e.target.value)}
                  className="flex-1 px-2.5 py-1.5 text-xs rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 outline-none"
                >
                  <option value="">Select a user to add...</option>
                  {availableUsers.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.firstName} {u.lastName} ({u.role.replace('_', ' ')}) — {u.teamId ? 'Assigned' : 'Unassigned'}
                    </option>
                  ))}
                </select>
                <Button
                  size="sm"
                  onClick={handleAddMember}
                  disabled={!selectedUserIdToAdd || isPending}
                  className="bg-blue-600 hover:bg-blue-700 text-white shrink-0 text-xs h-8"
                >
                  {isPending ? <Loader2 className="w-3 h-3 animate-spin" /> : 'Add to Squad'}
                </Button>
              </div>
            </div>

            {/* Current Members List */}
            <div className="flex-1 overflow-y-auto space-y-2 pr-1 text-xs">
              <div className="flex items-center justify-between text-[11px] font-semibold text-zinc-400 uppercase tracking-wider px-1">
                <span>Roster ({members.length} Callers)</span>
                <span>Round-Robin & Routing</span>
              </div>

              {members.length === 0 ? (
                <div className="py-8 text-center text-zinc-400 border border-dashed border-zinc-200 dark:border-zinc-800 rounded-lg">
                  No callers currently assigned to this squad. Select a user above to add them.
                </div>
              ) : (
                members.map((member) => (
                  <div
                    key={member.id}
                    className="p-2.5 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-850 hover:border-zinc-300 dark:hover:border-zinc-700 transition-colors flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-8 h-8 rounded-full bg-blue-100 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 font-bold flex items-center justify-center shrink-0 text-xs">
                        {member.firstName[0]}
                        {member.lastName[0]}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                            {member.firstName} {member.lastName}
                          </span>
                          <span className="text-[10px] uppercase font-bold px-1.5 py-0.5 rounded bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400 border border-zinc-200 dark:border-zinc-700">
                            {member.role.replace('_', ' ')}
                          </span>
                          {team.leadId === member.id && (
                            <span className="text-[10px] uppercase font-bold px-1.5 py-0.5 rounded bg-amber-100 dark:bg-amber-950 text-amber-700 dark:text-amber-300 border border-amber-300 dark:border-amber-800">
                              Lead
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-zinc-500 truncate flex items-center gap-2 mt-0.5">
                          <span className="flex items-center gap-1">
                            <Mail className="w-3 h-3 text-zinc-400" />
                            {member.email}
                          </span>
                          {member.phone && (
                            <span className="flex items-center gap-1">
                              <Phone className="w-3 h-3 text-zinc-400" />
                              {member.phone}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {/* If Intern Team, show Sub-Queue dropdown */}
                      {isInternTeam && (
                        <select
                          value={member.subQueue || ''}
                          onChange={(e) => handleSubQueueChange(member.id, e.target.value)}
                          className="px-2 py-1 text-[11px] rounded border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-zinc-800 dark:text-zinc-200 outline-none"
                          title="Intern Subscription Sub-Queue"
                        >
                          <option value="">No Sub-Queue</option>
                          <option value="subteam_1_registered_sellers">Squad 1: Reg. Sellers</option>
                          <option value="subteam_2_cold_db_sellers">Squad 2: Cold DB</option>
                          <option value="subteam_3_self_sourced_sellers">Squad 3: Self-Sourced</option>
                        </select>
                      )}

                      {/* Round-Robin Toggle Button */}
                      <button
                        type="button"
                        onClick={() => handleToggleRoundRobin(member.id, member.roundRobinEnabled ?? true)}
                        className={`px-2 py-1 rounded text-[11px] font-medium border transition-colors flex items-center gap-1 ${
                          member.roundRobinEnabled !== false
                            ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
                            : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-500 border-zinc-200 dark:border-zinc-700'
                        }`}
                        title="Toggle round-robin lead allocation"
                      >
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${
                            member.roundRobinEnabled !== false ? 'bg-emerald-500' : 'bg-zinc-400'
                          }`}
                        />
                        <span>{member.roundRobinEnabled !== false ? 'RR Active' : 'RR Off'}</span>
                      </button>

                      {/* Remove caller button */}
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => handleRemoveMember(member.id)}
                        disabled={isPending}
                        className="h-7 w-7 p-0 text-red-500 hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-950/40"
                        title="Remove from squad"
                      >
                        <UserMinus className="w-3.5 h-3.5" />
                      </Button>
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* Modal Footer */}
            <div className="pt-3 mt-3 border-t border-zinc-200 dark:border-zinc-800 flex justify-end">
              <Button variant="outline" onClick={() => setIsManageOpen(false)}>
                Done
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* 3. DELETE TEAM CONFIRMATION MODAL */}
      {isDeleteOpen && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl max-w-md w-full shadow-2xl p-6 relative animate-in fade-in zoom-in-95 duration-150">
            <button
              onClick={() => setIsDeleteOpen(false)}
              className="absolute top-4 right-4 text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="flex items-center gap-3 mb-4">
              <div className="p-2.5 rounded-full bg-red-100 dark:bg-red-950/60 text-red-600 dark:text-red-400 shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-zinc-900 dark:text-zinc-50">
                  Delete Calling Squad?
                </h3>
                <p className="text-xs text-zinc-500 mt-0.5">
                  Are you sure you want to delete <span className="font-semibold text-zinc-800 dark:text-zinc-200">{team.name}</span>?
                </p>
              </div>
            </div>

            {error && (
              <div className="mb-4 p-2.5 rounded bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-xs text-red-600 dark:text-red-400">
                {error}
              </div>
            )}

            <div className="mb-5 p-3 rounded bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/60 text-xs text-amber-800 dark:text-amber-300 space-y-1.5">
              <div className="font-semibold flex items-center gap-1.5">
                <Shield className="w-3.5 h-3.5" />
                <span>Safety & Member Preservation Invariant</span>
              </div>
              <p className="text-[11px] text-amber-700 dark:text-amber-400 leading-relaxed">
                Deleting this squad will <span className="font-bold">NOT</span> delete any tele-caller accounts.
                {members.length > 0 ? (
                  <>
                    {' '}The <span className="font-semibold">{members.length} assigned callers</span> will be safely moved to the Unassigned Pool and can be reassigned to other squads at any time.
                  </>
                ) : (
                  ' There are currently no callers assigned to this squad.'
                )}
              </p>
            </div>

            {members.length > 0 && (
              <div className="mb-4">
                <div className="text-[11px] font-semibold text-zinc-400 uppercase tracking-wider mb-1.5">
                  Callers to be Unassigned:
                </div>
                <div className="max-h-24 overflow-y-auto space-y-1 text-xs border border-zinc-100 dark:border-zinc-800 p-2 rounded bg-zinc-50 dark:bg-zinc-800/40">
                  {members.map((m) => (
                    <div key={m.id} className="text-zinc-700 dark:text-zinc-300 text-[11px] flex items-center justify-between">
                      <span>{m.firstName} {m.lastName}</span>
                      <span className="text-zinc-400">({m.role.replace('_', ' ')})</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-zinc-100 dark:border-zinc-800">
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsDeleteOpen(false)}
                disabled={isPending}
              >
                Cancel
              </Button>
              <Button
                type="button"
                variant="destructive"
                onClick={handleDeleteSubmit}
                disabled={isPending}
                className="bg-red-600 hover:bg-red-700 text-white"
              >
                {isPending ? (
                  <span className="flex items-center gap-1.5">
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    Deleting...
                  </span>
                ) : (
                  'Yes, Delete Squad'
                )}
              </Button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
