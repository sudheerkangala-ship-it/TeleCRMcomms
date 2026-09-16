'use client';

import { useState, useEffect, Suspense } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { usePathname, useSearchParams } from 'next/navigation';
import { UserRole } from '@/lib/auth/roles';
import {
  LayoutDashboard,
  Users,
  PhoneCall,
  MessageSquare,
  Activity,
  BarChart3,
  Settings,
  ChevronDown,
  Database,
} from 'lucide-react';

interface SidebarProps {
  role: UserRole;
}

interface NavSubItem {
  title: string;
  href: string;
  phase?: number;
  roles?: UserRole[];
}

interface NavItem {
  title: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: string;
  phase?: number;
  roles?: UserRole[];
  children?: NavSubItem[];
}

function SidebarContent({ role }: SidebarProps) {
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const settingsHref =
    role === 'admin' || role === 'super_admin' ? '/admin/users' : '/admin/merge-queue';

  const navigation: NavItem[] = [
    {
      title: 'Dashboard',
      href: '/dashboard',
      icon: LayoutDashboard,
      roles: ['admin', 'manager', 'team_lead', 'caller', 'viewer'],
    },
    {
      title: 'Contacts Grid',
      href: '/contacts',
      icon: Users,
      badge: '29k',
      roles: ['admin', 'manager', 'team_lead', 'caller'],
      children: [
        { title: 'All Registered', href: '/contacts' },
        { title: 'Registered Buyers (1.8k)', href: '/contacts?type=buyer' },
        { title: 'Registered Sellers (27.2k)', href: '/contacts?type=seller' },
      ],
    },
    {
      title: 'Master Directory',
      href: '/directory',
      icon: Database,
      badge: '866k',
      roles: ['admin', 'manager', 'team_lead', 'caller'],
    },
    {
      title: 'Calling Console',
      href: '/calling',
      icon: PhoneCall,
      roles: ['admin', 'manager', 'team_lead', 'caller'],
      children: [
        { title: 'Live Calling Console', href: '/calling' },
        { title: 'My Work Queue', href: '/calling/queue' },
        { title: 'All Follow-ups', href: '/follow-ups' },
      ],
    },
    {
      title: 'Communication',
      href: '/messaging/composer',
      icon: MessageSquare,
      roles: ['admin', 'manager', 'team_lead', 'caller'],
      children: [
        { title: 'Composer', href: '/messaging/composer' },
        { title: 'Campaign Hub', href: '/campaigns' },
      ],
    },
    {
      title: 'Delivery Health',
      href: '/delivery-health',
      icon: Activity,
      roles: ['admin', 'manager'],
    },
    {
      title: 'Reports & Analytics',
      href: '/reports/productivity',
      icon: BarChart3,
      roles: ['admin', 'manager', 'team_lead', 'caller', 'viewer'],
      children: [
        { title: 'Caller Productivity', href: '/reports/productivity' },
        { title: 'Conversion Funnel', href: '/reports/funnel' },
        { title: 'Channel Performance', href: '/reports/channels' },
        { title: 'Database Health & Coverage', href: '/reports/db-health' },
      ],
    },
    {
      title: 'Settings',
      href: settingsHref,
      icon: Settings,
      roles: ['admin', 'manager', 'team_lead'],
      children: [
        { title: 'User Management', href: '/admin/users', roles: ['admin'] },
        { title: 'Merge Review Queue', href: '/admin/merge-queue', roles: ['admin', 'manager', 'team_lead'] },
        { title: 'Activity & Audit Trail', href: '/admin/audit-log', roles: ['admin'] },
        { title: 'Dispositions Setup', href: '/admin/dispositions', roles: ['admin'] },
        { title: 'Integrations (ICS & Apollo)', href: '/admin/integrations', roles: ['admin'] },
      ],
    },
  ];

  // Filter items by role (super_admin has full access to everything)
  const visibleNav = navigation.filter(
    (item) => role === 'super_admin' || !item.roles || item.roles.includes(role)
  );

  // Initialize open sections: automatically expand sections that match current path
  const [openSections, setOpenSections] = useState<Record<string, boolean>>(() => {
    const initial: Record<string, boolean> = {};
    visibleNav.forEach((item) => {
      const isParentActive =
        pathname === item.href ||
        pathname.startsWith(item.href + '/') ||
        (item.title === 'Settings' && pathname.startsWith('/admin'));
      const isChildActive = item.children?.some((c) => {
        const pathOnly = c.href.split('?')[0];
        return pathname === pathOnly || (pathOnly !== '/contacts' && pathOnly !== '/calling' && pathname.startsWith(pathOnly));
      });
      initial[item.title] = isParentActive || Boolean(isChildActive);
    });
    return initial;
  });

  // Whenever pathname changes, keep the active section open
  useEffect(() => {
    visibleNav.forEach((item) => {
      const isParentActive =
        pathname === item.href ||
        pathname.startsWith(item.href + '/') ||
        (item.title === 'Settings' && pathname.startsWith('/admin'));
      const isChildActive = item.children?.some((c) => {
        const pathOnly = c.href.split('?')[0];
        return pathname === pathOnly || (pathOnly !== '/contacts' && pathOnly !== '/calling' && pathname.startsWith(pathOnly));
      });
      if (isParentActive || isChildActive) {
        setOpenSections((prev) => ({ ...prev, [item.title]: true }));
      }
    });
  }, [pathname]);

  const toggleSection = (title: string) => {
    setOpenSections((prev) => ({
      ...prev,
      [title]: !prev[title],
    }));
  };

  const expandAll = () => {
    const allOpen: Record<string, boolean> = {};
    visibleNav.forEach((item) => {
      allOpen[item.title] = true;
    });
    setOpenSections(allOpen);
  };

  const collapseAll = () => {
    const allClosed: Record<string, boolean> = {};
    visibleNav.forEach((item) => {
      allClosed[item.title] = false;
    });
    setOpenSections(allClosed);
  };

  const homeHref = '/dashboard';

  return (
    <aside className="w-64 border-r border-[#001f4d] bg-[#00265c] text-blue-100 flex flex-col h-screen select-none shrink-0 shadow-lg">
      {/* Brand Header with Original Procucev Logo */}
      <div className="h-16 px-4 border-b border-[#003882]/50 flex items-center bg-[#001d47]">
        <Link href={homeHref} prefetch={true} className="flex items-center group py-1">
          {/* Logo container with clean white background for authentic contrast */}
          <div className="bg-white rounded-md px-3 py-1.5 flex items-center justify-center shadow-sm border border-zinc-200/50">
            <Image
              src="/procucev-logo.png"
              alt="PROCUCEV - Redefining Procurement"
              width={140}
              height={28}
              className="h-6 w-auto object-contain"
              priority
            />
          </div>
        </Link>
      </div>

      {/* Nav Controls Bar (Collapse/Expand All) */}
      <div className="px-3 py-1.5 border-b border-[#003882]/40 bg-[#001f4a]/70 flex items-center justify-between text-[10px] text-blue-200/70">
        <span className="font-semibold uppercase tracking-wider text-[9px] text-blue-200/80">Navigation</span>
        <div className="flex items-center gap-2">
          <button
            onClick={expandAll}
            className="hover:text-[#00D2FF] transition-colors cursor-pointer"
            title="Expand all sections"
          >
            Expand
          </button>
          <span>•</span>
          <button
            onClick={collapseAll}
            className="hover:text-white transition-colors cursor-pointer"
            title="Collapse all sections"
          >
            Collapse
          </button>
        </div>
      </div>

      {/* Nav Items Accordion */}
      <nav className="flex-1 overflow-y-auto px-2 py-2 space-y-0.5">
        {visibleNav.map((item) => {
          const hasChildren = item.children && item.children.length > 0;
          const isOpen = Boolean(openSections[item.title]);

          const isDirectActive =
            pathname === item.href ||
            (item.href !== '/dashboard' && pathname.startsWith(item.href + '/')) ||
            (item.title === 'Settings' && pathname.startsWith('/admin'));
          const isChildActive = Boolean(
            item.children?.some((c) => {
              const childPath = c.href.split('?')[0];
              return pathname === childPath || (childPath !== '/contacts' && childPath !== '/calling' && pathname.startsWith(childPath + '/'));
            })
          );
          const isParentActive = isDirectActive || isChildActive;

          const Icon = item.icon;

          return (
            <div key={item.title} className="rounded-md overflow-hidden">
              {/* Section Header Row */}
              <div
                className={`flex items-center justify-between px-2 py-1.5 rounded-md text-xs font-medium transition-all ${
                  isParentActive
                    ? 'bg-[#003882] text-white font-semibold border-l-2 border-[#FF4D00] shadow-sm'
                    : 'text-blue-100/90 hover:bg-white/10 hover:text-white'
                }`}
              >
                {/* Main Link / Nav Trigger */}
                <Link
                  href={item.href}
                  prefetch={true}
                  onClick={() => {
                    if (hasChildren && !isOpen) {
                      setOpenSections((prev) => ({ ...prev, [item.title]: true }));
                    }
                  }}
                  className="flex items-center gap-2 truncate flex-1"
                >
                  <Icon
                    className={`w-3.5 h-3.5 shrink-0 ${
                      isParentActive ? 'text-[#00D2FF]' : 'text-blue-300/80'
                    }`}
                  />
                  <span className="truncate">{item.title}</span>
                </Link>

                {/* Dropdown Toggle Button (Chevron) */}
                {hasChildren && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      toggleSection(item.title);
                    }}
                    className="p-1 rounded hover:bg-white/10 text-blue-300 hover:text-white transition-colors cursor-pointer"
                    aria-label={`Toggle ${item.title} dropdown`}
                  >
                    <ChevronDown
                      className={`w-3.5 h-3.5 transition-transform duration-200 ${
                        isOpen ? 'rotate-0 text-[#FF4D00]' : '-rotate-90 text-blue-300/70'
                      }`}
                    />
                  </button>
                )}
              </div>

              {/* Collapsible Dropdown Sub-Items */}
              {hasChildren && (
                <div
                  className={`overflow-hidden transition-all duration-200 ${
                    isOpen ? 'max-h-80 opacity-100 mt-0.5' : 'max-h-0 opacity-0'
                  }`}
                >
                  <div className="ml-4 pl-2.5 border-l border-blue-400/20 space-y-0.5 py-0.5">
                    {item.children!
                      .filter((c) => role === 'super_admin' || !c.roles || c.roles.includes(role))
                      .map((sub) => {
                        const [subPath, subQuery] = sub.href.split('?');
                        let isSubActive = false;
                        if (subQuery) {
                          const params = new URLSearchParams(subQuery);
                          const matchAll = Array.from(params.entries()).every(
                            ([k, v]) => searchParams.get(k) === v
                          );
                          isSubActive = pathname === subPath && matchAll;
                        } else {
                          const hasSiblingWithQuery = item.children?.some(
                            (other) => other !== sub && other.href.startsWith(subPath + '?')
                          );
                          if (hasSiblingWithQuery && searchParams.toString()) {
                            isSubActive = false;
                          } else {
                            isSubActive = pathname === subPath;
                          }
                        }
                        return (
                          <Link
                            key={sub.title}
                            href={sub.href}
                            prefetch={true}
                            className={`flex items-center justify-between px-2 py-1 rounded text-[11px] transition-colors group ${
                              isSubActive
                                ? 'text-white font-semibold bg-[#FF4D00]/20 border border-[#FF4D00]/30'
                                : 'text-blue-200/80 hover:text-white hover:bg-white/10'
                            }`}
                          >
                            <span className="truncate flex items-center gap-1.5">
                              <span
                                className={`w-1 h-1 rounded-full transition-colors ${
                                  isSubActive
                                    ? 'bg-[#FF4D00]'
                                    : 'bg-blue-300/60 group-hover:bg-[#00D2FF]'
                                }`}
                              />
                              {sub.title}
                            </span>
                            {sub.phase && (
                              <span className="text-[8px] px-1 py-0.2 rounded bg-[#001a40] text-blue-200/80 font-mono border border-blue-400/20">
                                P{sub.phase}
                              </span>
                            )}
                          </Link>
                        );
                      })}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </nav>

      {/* Footer / Brand & Database Scale Indicator */}
      <div className="p-2.5 border-t border-[#003882]/50 bg-[#001d47] text-xs text-blue-200 flex flex-col gap-1.5">
        <div className="flex items-center justify-between text-[11px]">
          <span className="text-blue-200/80">Database Scale:</span>
          <span className="font-mono text-white text-[11px] font-semibold">900k / 3M</span>
        </div>
        <div className="w-full bg-[#001637] rounded-full h-1.5 overflow-hidden border border-blue-900/40">
          <div className="bg-gradient-to-r from-[#003882] via-[#00D2FF] to-[#FF4D00] h-1.5 rounded-full w-[30%]" />
        </div>
        <div className="flex items-center justify-between text-[10px] text-blue-200/80 pt-0.5">
          <span className="flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-[#00D2FF] animate-pulse" />
            <span className="text-blue-100">Procucev Cloud</span>
          </span>
          <span className="font-mono text-[#FF4D00]">v1.0-alpha</span>
        </div>
      </div>
    </aside>
  );
}

export function Sidebar(props: SidebarProps) {
  return (
    <Suspense
      fallback={
        <aside className="w-64 border-r border-[#001f4d] bg-[#00265c] text-blue-100 flex flex-col h-screen select-none shrink-0 shadow-lg" />
      }
    >
      <SidebarContent {...props} />
    </Suspense>
  );
}
