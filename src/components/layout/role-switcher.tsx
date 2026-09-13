'use client';

import { useTransition } from 'react';
import { UserRole } from '@/lib/auth/roles';
import { switchActiveRole } from '@/app/actions/auth-actions';
import { Badge } from '@/components/ui/badge';
import { Shield, ChevronDown, Check } from 'lucide-react';
import { useState, useRef, useEffect } from 'react';

interface RoleSwitcherProps {
  currentRole: UserRole;
  currentEmail: string;
  userName: string;
}

const ROLES: Array<{
  role: UserRole;
  label: string;
  desc: string;
  badgeVariant: 'destructive' | 'purple' | 'blue' | 'success' | 'secondary';
}> = [
  {
    role: 'super_admin',
    label: 'Super Admin (Sudheer Kangala)',
    desc: 'Unrestricted master access: all 20 permissions, unmasked PII, all consoles',
    badgeVariant: 'purple',
  },
  {
    role: 'admin',
    label: 'Admin (Arjun Mehta)',
    desc: 'Full system control, users, integrations, templates, audit log',
    badgeVariant: 'destructive',
  },
  {
    role: 'manager',
    label: 'Manager (Priya Sharma)',
    desc: 'Full contact visibility, campaigns, call logs, export',
    badgeVariant: 'purple',
  },
  {
    role: 'team_lead',
    label: 'Team Lead (Rohan Varma)',
    desc: 'Team contacts, assign within team, team reports & call logs',
    badgeVariant: 'blue',
  },
  {
    role: 'caller',
    label: 'Caller (Neha Patel)',
    desc: 'Only assigned contacts, calling queue, dispositions, masked PII',
    badgeVariant: 'success',
  },
  {
    role: 'viewer',
    label: 'Viewer (Sanjay Gupta)',
    desc: 'Read-only aggregate reports & analytics, no contact PII',
    badgeVariant: 'secondary',
  },
];

export function RoleSwitcher({ currentRole, currentEmail, userName }: RoleSwitcherProps) {
  const [isPending, startTransition] = useTransition();
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const activeRoleConfig = ROLES.find((r) => r.role === currentRole) || ROLES[0];

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleSelectRole = (role: UserRole) => {
    setIsOpen(false);
    startTransition(async () => {
      await switchActiveRole(role);
    });
  };

  return (
    <div className="relative" ref={dropdownRef}>
      <button
        onClick={() => setIsOpen(!isOpen)}
        disabled={isPending}
        className="flex items-center gap-2 px-2.5 py-1.5 rounded-md border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 hover:bg-zinc-100 dark:hover:bg-zinc-800/80 transition-colors text-left"
        title="Switch simulated role for testing RBAC boundaries"
      >
        <Shield className="w-3.5 h-3.5 text-zinc-500" />
        <div className="flex flex-col">
          <div className="flex items-center gap-1.5">
            <span className="text-xs font-medium text-zinc-900 dark:text-zinc-100">
              {userName}
            </span>
            <Badge variant={activeRoleConfig.badgeVariant}>
              {currentRole.replace('_', ' ')}
            </Badge>
          </div>
          <span className="text-[10px] text-zinc-500 truncate max-w-[150px]">
            {currentEmail}
          </span>
        </div>
        <ChevronDown className="w-3 h-3 text-zinc-400 ml-1" />
      </button>

      {isOpen && (
        <div className="absolute right-0 mt-1.5 w-72 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 shadow-lg z-50 p-1 divide-y divide-zinc-100 dark:divide-zinc-800">
          <div className="p-2">
            <span className="text-[10px] font-semibold tracking-wider text-zinc-400 uppercase">
              Simulate Role (RBAC Testing)
            </span>
          </div>
          <div className="py-1 space-y-0.5">
            {ROLES.map((r) => {
              const isSelected = r.role === currentRole;
              return (
                <button
                  key={r.role}
                  onClick={() => handleSelectRole(r.role)}
                  className={`w-full text-left px-2.5 py-2 rounded-md flex items-start justify-between gap-2 transition-colors ${
                    isSelected
                      ? 'bg-zinc-100 dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 font-medium'
                      : 'hover:bg-zinc-50 dark:hover:bg-zinc-800/60 text-zinc-700 dark:text-zinc-300'
                  }`}
                >
                  <div className="flex flex-col">
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-medium">{r.label}</span>
                      <Badge variant={r.badgeVariant}>{r.role.replace('_', ' ')}</Badge>
                    </div>
                    <span className="text-[10px] text-zinc-500 leading-snug mt-0.5">
                      {r.desc}
                    </span>
                  </div>
                  {isSelected && (
                    <Check className="w-4 h-4 text-blue-600 dark:text-blue-400 mt-0.5 shrink-0" />
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
