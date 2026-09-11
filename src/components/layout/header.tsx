'use client';

import { AppUser } from '@/lib/auth/session';
import { RoleSwitcher } from './role-switcher';
import { clearSession } from '@/app/actions/auth-actions';
import { Search, LogOut } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface HeaderProps {
  user: AppUser;
}

export function Header({ user }: HeaderProps) {
  return (
    <header className="h-12 border-b border-zinc-200 dark:border-zinc-800 bg-white/95 dark:bg-[#090d16]/95 backdrop-blur px-4 flex items-center justify-between z-10 shrink-0">
      {/* Global Search Bar */}
      <div className="flex items-center gap-3 flex-1 max-w-md">
        <div className="relative w-full">
          <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400" />
          <input
            type="text"
            placeholder="Search contacts, phone, GSTIN, companies... (Cmd + K)"
            className="w-full h-8 pl-8 pr-4 text-xs bg-zinc-50 dark:bg-zinc-900/80 border border-zinc-200 dark:border-zinc-800 rounded-md focus:outline-none focus:ring-1 focus:ring-[#003882] focus:border-[#003882] dark:focus:ring-[#00D2FF] dark:focus:border-[#00D2FF] text-zinc-800 dark:text-zinc-200 placeholder:text-zinc-400"
          />
        </div>
      </div>

      {/* Right Controls: Role Switcher, Logout */}
      <div className="flex items-center gap-3">
        {/* Interactive Role Switcher */}
        <RoleSwitcher
          currentRole={user.role}
          currentEmail={user.email}
          userName={`${user.firstName} ${user.lastName}`}
        />

        {/* Logout button */}
        <form action={clearSession}>
          <Button
            type="submit"
            variant="ghost"
            size="icon"
            className="h-8 w-8 text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200"
            title="Sign out / reset role"
          >
            <LogOut className="w-3.5 h-3.5" />
          </Button>
        </form>
      </div>
    </header>
  );
}
