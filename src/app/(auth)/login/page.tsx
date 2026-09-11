import Image from 'next/image';
import { loginWithRole } from '@/app/actions/auth-actions';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { Shield, ArrowRight, PhoneCall, Users, Lock } from 'lucide-react';

export default function LoginPage() {
  const DEMO_ACCOUNTS = [
    {
      role: 'admin' as const,
      name: 'Arjun Mehta',
      email: 'admin@procucev.com',
      badge: 'Admin',
      badgeVariant: 'destructive' as const,
      desc: 'Full system control, users & teams, DLT templates, audit trail',
    },
    {
      role: 'manager' as const,
      name: 'Priya Sharma',
      email: 'manager@procucev.com',
      badge: 'Manager',
      badgeVariant: 'purple' as const,
      desc: 'All 900k contacts, assign lists, campaign approval, exports',
    },
    {
      role: 'team_lead' as const,
      name: 'Rohan Varma',
      email: 'teamlead@procucev.com',
      badge: 'Team Lead',
      badgeVariant: 'blue' as const,
      desc: 'North India squad, caller queue monitoring, team call logs',
    },
    {
      role: 'caller' as const,
      name: 'Neha Patel',
      email: 'caller@procucev.com',
      badge: 'Caller',
      badgeVariant: 'success' as const,
      desc: 'Assigned queue, enforced dispositions, follow-ups, masked PII',
    },
    {
      role: 'viewer' as const,
      name: 'Sanjay Gupta',
      email: 'viewer@procucev.com',
      badge: 'Viewer',
      badgeVariant: 'secondary' as const,
      desc: 'Executive analytics, conversion funnels, zero contact PII',
    },
  ];

  return (
    <div className="min-h-screen bg-[#090d16] flex flex-col justify-center items-center p-4 text-zinc-100 font-sans">
      <div className="max-w-md w-full space-y-4">
        {/* Brand Header with Original Logo */}
        <div className="text-center space-y-2.5">
          <div className="bg-white rounded-xl p-3 shadow-xl inline-flex items-center justify-center border border-zinc-200/40 mx-auto">
            <Image
              src="/procucev-logo.png"
              alt="PROCUCEV - Redefining Procurement"
              width={260}
              height={56}
              className="h-10 w-auto object-contain"
              priority
            />
          </div>
          <div className="flex items-center justify-center gap-2">
            <span className="text-lg font-black tracking-wider text-white">REACH</span>
            <span className="text-[10px] font-bold text-[#FF4D00] bg-[#FF4D00]/15 px-2 py-0.5 rounded border border-[#FF4D00]/30 font-mono">
              ENTERPRISE PLATFORM
            </span>
          </div>
          <p className="text-xs text-zinc-400 max-w-sm mx-auto">
            Industrial Procurement Outreach, Telecalling & Multi-Channel Communications Engine
          </p>
        </div>

        {/* 1-Click Role-Based Quick Login */}
        <div className="rounded-xl border border-zinc-800 bg-zinc-900/90 p-5 shadow-2xl space-y-4 backdrop-blur">
          <div className="flex items-center justify-between pb-2 border-b border-zinc-800">
            <span className="text-xs font-bold text-zinc-200 uppercase tracking-wider flex items-center gap-1.5">
              <Shield className="w-3.5 h-3.5 text-blue-500" />
              Sign in with Role Persona
            </span>
            <span className="text-[10px] text-zinc-400 font-mono">RBAC Sandbox</span>
          </div>

          <div className="space-y-2">
            {DEMO_ACCOUNTS.map((acc) => (
              <form key={acc.role} action={loginWithRole.bind(null, acc.role)}>
                <button
                  type="submit"
                  className="w-full text-left p-3 rounded-lg border border-zinc-800/90 bg-zinc-950/60 hover:bg-zinc-800/80 hover:border-zinc-700 transition-all flex items-center justify-between group"
                >
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold text-zinc-100 group-hover:text-blue-400 transition-colors">
                        {acc.name}
                      </span>
                      <Badge variant={acc.badgeVariant}>{acc.badge}</Badge>
                    </div>
                    <p className="text-[11px] text-zinc-400 leading-snug">{acc.desc}</p>
                    <span className="text-[10px] font-mono text-zinc-400">{acc.email}</span>
                  </div>
                  <ArrowRight className="w-4 h-4 text-zinc-600 group-hover:text-white group-hover:translate-x-0.5 transition-all shrink-0 ml-2" />
                </button>
              </form>
            ))}
          </div>
        </div>

        {/* Security and Scale Note */}
        <div className="text-center space-y-1 text-[11px] text-zinc-400">
          <p>
            Scale Target: 900,000 to 3,000,000 Verified B2B Contacts
          </p>
          <p className="font-mono text-zinc-400">
            India Telecom DLT Registered · Strict Supabase RLS Isolation
          </p>
        </div>
      </div>
    </div>
  );
}
