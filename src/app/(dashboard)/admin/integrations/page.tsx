import { requireRole } from '@/lib/auth/session';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  PhoneCall,
  Sparkles,
  CheckCircle2,
  AlertCircle,
  Key,
  Globe,
  Radio,
  FileCode,
  ArrowUpRight,
  ShieldCheck,
} from 'lucide-react';
import Link from 'next/link';

export const metadata = {
  title: 'External Integrations | Procucev Reach',
  description: 'Carrier telephony trunking (ICS) and external enrichment connectors (Apollo.io).',
};

export default async function AdminIntegrationsPage() {
  await requireRole(['admin']);

  const isIcsConfigured = Boolean(process.env.ICS_AUTH_TOKEN && process.env.ICS_AUTH_TOKEN !== 'mock-ics-token');
  const isApolloConfigured = Boolean(process.env.APOLLO_API_KEY);

  return (
    <div className="w-full space-y-3">
      {/* Header */}
      <div className="flex items-center justify-between gap-2.5">
        <Badge variant="outline" className="text-[10px] uppercase font-mono tracking-wider bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400 border-emerald-300 dark:border-emerald-800">
          Gateway Active
        </Badge>

        <div className="flex items-center gap-2">
          <Link href="/admin/dispositions">
            <Button variant="outline" size="sm" className="h-8 text-xs gap-1.5">
              Call Dispositions
            </Button>
          </Link>
          <Link href="/calling">
            <Button size="sm" className="h-8 text-xs gap-1.5">
              <PhoneCall className="h-3.5 w-3.5" />
              Calling Workstation
            </Button>
          </Link>
        </div>
      </div>

      {/* Integration Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* ICS Voice Adapter */}
        <Card className="border-zinc-200 dark:border-zinc-800 shadow-sm relative overflow-hidden">
          <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-blue-600 to-indigo-600" />
          <CardHeader className="pb-3">
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-lg bg-blue-50 text-blue-700 dark:bg-blue-950/50 dark:text-blue-400 border border-blue-200 dark:border-blue-900">
                  <PhoneCall className="h-5 w-5" />
                </div>
                <div>
                  <CardTitle className="text-base font-semibold">Telephony & ICS Messaging Gateway</CardTitle>
                </div>
              </div>
              <Badge
                variant="outline"
                className="text-[10px] font-mono uppercase bg-emerald-50 text-emerald-700 border-emerald-300 dark:bg-emerald-950/30 dark:text-emerald-400"
              >
                Manual Dialing Active
              </Badge>
            </div>
          </CardHeader>
          <CardContent className="space-y-4 pt-1">
            <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">
              Telecallers dial directly on mobile phones with 1-click clipboard copying. ICS provides WhatsApp Business API and India DLT SMS alerts.
            </p>

            <div className="rounded-md bg-zinc-50 dark:bg-zinc-900/50 p-3 space-y-2 text-xs font-mono border border-zinc-200 dark:border-zinc-800">
              <div className="flex justify-between">
                <span className="text-zinc-500">Voice Calling Mode:</span>
                <span className="font-semibold text-emerald-700 dark:text-emerald-400">Manual Mobile Dial (Corporate SIM)</span>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-500">Caller ID Trunk:</span>
                <span className="font-semibold text-zinc-800 dark:text-zinc-200">
                  {process.env.ICS_CALLER_ID || (isIcsConfigured ? '+91 22 6988 0000' : 'Mock Simulator Trunk')}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-500">Telephony Engine:</span>
                <span className="font-semibold text-zinc-800 dark:text-zinc-200">
                  {isIcsConfigured ? 'ICS Cloud PBX Trunk' : 'Development Simulator'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-500">Telemetry Webhook:</span>
                <span className="font-semibold text-primary">/api/webhooks/ics</span>
              </div>
            </div>

            <div className="flex items-center justify-between pt-2">
              <span className="text-[11px] text-zinc-500">
                Documentation: <span className="font-mono text-zinc-700 dark:text-zinc-300">INTEGRATIONS.md</span>
              </span>
              <Badge
                variant="outline"
                className={`text-[10px] font-mono gap-1 ${
                  isIcsConfigured
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-300 dark:bg-emerald-950/40 dark:text-emerald-400'
                    : 'bg-zinc-100 text-zinc-600 border-zinc-300 dark:bg-zinc-800 dark:text-zinc-400'
                }`}
              >
                <CheckCircle2 className="h-3 w-3 text-emerald-600 dark:text-emerald-400" />
                {isIcsConfigured ? 'Trunk Live' : 'Mock Active'}
              </Badge>
            </div>
          </CardContent>
        </Card>

        {/* Apollo.io B2B Intelligence & Outbound Email Gateway */}
        <Card className="border-zinc-200 dark:border-zinc-800 shadow-sm relative overflow-hidden">
          <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-purple-600 to-pink-600" />
          <CardHeader className="pb-3">
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-lg bg-purple-50 text-purple-700 dark:bg-purple-950/50 dark:text-purple-400 border border-purple-200 dark:border-purple-900">
                  <Sparkles className="h-5 w-5" />
                </div>
                <div>
                  <CardTitle className="text-base font-semibold">Apollo.io B2B Intelligence & Email Gateway</CardTitle>
                </div>
              </div>
              <Badge
                variant="outline"
                className="text-[10px] font-mono uppercase bg-purple-50 text-purple-700 border-purple-300 dark:bg-purple-950/30 dark:text-purple-400"
              >
                {isApolloConfigured ? 'Email Active (Live)' : 'Email Active (Sandbox)'}
              </Badge>
            </div>
          </CardHeader>
          <CardContent className="space-y-4 pt-1">
            <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">
              Enriches industrial decision-maker emails, handles direct 1-to-1 email outreach via connected mailboxes, enrolls audience segments into cold drip sequences, and tracks delivery callbacks.
            </p>

            <div className="rounded-md bg-zinc-50 dark:bg-zinc-900/50 p-3 space-y-2 text-xs font-mono border border-zinc-200 dark:border-zinc-800">
              <div className="flex justify-between">
                <span className="text-zinc-500">API Status:</span>
                <span className="font-semibold text-zinc-800 dark:text-zinc-200">
                  {isApolloConfigured ? 'Live Production Key' : 'Dev Simulator Mode'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-500">Outbound Mailbox:</span>
                <span className="font-semibold text-purple-700 dark:text-purple-400">
                  outreach@procucev.com (Active)
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-500">Sequence Engine:</span>
                <span className="font-semibold text-zinc-800 dark:text-zinc-200">
                  4 Active Procurement Sequences
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-500">Telemetry Webhook:</span>
                <span className="font-semibold text-primary">/api/webhooks/apollo</span>
              </div>
            </div>

            <div className="flex items-center justify-between pt-2">
              <Link href="/campaigns/apollo" className="text-[11px] text-purple-600 dark:text-purple-400 hover:underline flex items-center gap-1">
                <span>Manage B2B Enrichment</span>
                <ArrowUpRight className="h-3 w-3" />
              </Link>
              <Badge
                variant="outline"
                className="bg-emerald-50 text-emerald-700 border-emerald-300 dark:bg-emerald-950/40 dark:text-emerald-400 text-[10px] font-mono gap-1"
              >
                <CheckCircle2 className="h-3 w-3 text-emerald-600" />
                Email Enablement Ready
              </Badge>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Standalone DB Architecture Reminder */}
      <Card className="border-blue-200 dark:border-blue-900/50 bg-blue-50/50 dark:bg-blue-950/20">
        <CardContent className="p-4 flex items-start gap-3">
          <ShieldCheck className="h-5 w-5 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
          <div className="text-xs text-blue-900 dark:text-blue-200 space-y-1">
            <span className="font-semibold block">Procucev Zero-Coupling Architecture Standard</span>
            <p className="text-blue-800 dark:text-blue-300 leading-relaxed">
              Reach runs on its own isolated Supabase database instance. No direct database queries or foreign-key links are ever made to Procucev core ERP, QUA AI, GMT, or BFS production databases. All data enters strictly via CSV file ingestion, outbound telephony webhooks, or authenticated REST sync.
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
