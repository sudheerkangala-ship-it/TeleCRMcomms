'use client';

import { useState, useTransition } from 'react';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Sparkles,
  Building2,
  Mail,
  PhoneCall,
  CheckCircle2,
  AlertTriangle,
  Zap,
  Globe,
  RefreshCw,
  ExternalLink,
  ShieldCheck,
  Briefcase,
  Users,
} from 'lucide-react';
import Link from 'next/link';
import { ApolloCreditStatus, ApolloEnrichResult } from '@/lib/integrations/apollo/adapter';
import { runApolloEnrichmentAction } from '@/app/actions/campaign-actions';
import { UserRole } from '@/lib/auth/roles';

interface ContactToEnrich {
  id: string;
  name: string;
  companyName?: string | null;
  city?: string | null;
  phone?: string | null;
  email?: string | null;
  designation?: string | null;
  needsEmail: boolean;
  needsPhone: boolean;
}

interface ApolloClientProps {
  quota: ApolloCreditStatus;
  contacts: ContactToEnrich[];
  currentUserRole: UserRole;
}

export function ApolloClient({ quota, contacts, currentUserRole }: ApolloClientProps) {
  const [contactList, setContactList] = useState<ContactToEnrich[]>(contacts);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [enrichmentResults, setEnrichmentResults] = useState<ApolloEnrichResult[]>([]);
  const [isPending, startTransition] = useTransition();

  const canManage = currentUserRole === 'admin' || currentUserRole === 'manager';

  const handleToggleSelect = (id: string) => {
    if (selectedIds.includes(id)) {
      setSelectedIds(selectedIds.filter((i) => i !== id));
    } else {
      setSelectedIds([...selectedIds, id]);
    }
  };

  const handleSelectAll = () => {
    if (selectedIds.length === contactList.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(contactList.map((c) => c.id));
    }
  };

  const handleEnrichSelected = () => {
    if (selectedIds.length === 0) return;

    startTransition(async () => {
      try {
        const res = await runApolloEnrichmentAction(selectedIds);
        if (res.success && res.results) {
          setEnrichmentResults(res.results);

          // Update local contact list state with verified data
          setContactList(
            contactList.map((c) => {
              const matched = res.results.find((r) => r.contactId === c.id);
              if (matched && matched.enrichedData) {
                return {
                  ...c,
                  email: matched.enrichedData.email || c.email,
                  designation: matched.enrichedData.title || c.designation,
                  needsEmail: false,
                };
              }
              return c;
            })
          );
        }
      } catch (err: unknown) {
        alert(err instanceof Error ? err.message : 'Enrichment failed');
      }
    });
  };

  const percentCredits = Math.round((quota.creditsRemaining / quota.creditsTotal) * 100);

  return (
    <div className="w-full space-y-3">
      {/* Header */}
      <div className="flex items-center justify-between gap-2.5">
        <Badge variant="outline" className="text-[10px] uppercase font-mono tracking-wider bg-purple-50 text-purple-700 dark:bg-purple-950/40 dark:text-purple-400 border-purple-300 dark:border-purple-800">
          API Sandbox Active
        </Badge>

        <div className="flex items-center gap-2">
          {canManage && (
            <Button
              size="sm"
              onClick={handleEnrichSelected}
              disabled={isPending || selectedIds.length === 0}
              className="h-8 text-xs gap-1.5 bg-purple-600 hover:bg-purple-700 text-white"
            >
              <Sparkles className="h-3.5 w-3.5" />
              {isPending
                ? 'Enriching Accounts...'
                : `Enrich Selected (${selectedIds.length})`}
            </Button>
          )}
        </div>
      </div>

      {/* Quota & Meter Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card className="border-zinc-200 dark:border-zinc-800 shadow-sm">
          <CardContent className="p-4 space-y-2">
            <div className="flex items-center justify-between text-xs text-zinc-500">
              <span>Apollo Credit Quota</span>
              <Badge variant="outline" className="text-[10px] font-mono">
                {quota.planName}
              </Badge>
            </div>
            <div className="flex items-baseline justify-between">
              <div className="text-2xl font-bold font-mono text-zinc-900 dark:text-zinc-50">
                {quota.creditsRemaining.toLocaleString()}
              </div>
              <div className="text-xs text-zinc-500 font-mono">
                of {quota.creditsTotal.toLocaleString()} Credits
              </div>
            </div>
            <div className="w-full bg-zinc-200 dark:bg-zinc-700 h-1.5 rounded-full overflow-hidden">
              <div
                className="bg-purple-600 h-full"
                style={{ width: `${percentCredits}%` }}
              />
            </div>
            <div className="text-[10px] text-zinc-400 font-mono flex justify-between">
              <span>Renews: {quota.renewalDate}</span>
              <span>1 credit / verified contact</span>
            </div>
          </CardContent>
        </Card>

        <Card className="border-zinc-200 dark:border-zinc-800 shadow-sm">
          <CardContent className="p-4 space-y-2">
            <div className="flex items-center justify-between text-xs text-zinc-500">
              <span>Match Engine Precision</span>
              <ShieldCheck className="h-4 w-4 text-emerald-500" />
            </div>
            <div className="text-2xl font-bold font-mono text-emerald-600 dark:text-emerald-400">
              92.4% Avg
            </div>
            <p className="text-[11px] text-zinc-500">
              Deterministic matching rule: Company Domain + Person Full Name + City.
            </p>
          </CardContent>
        </Card>

        <Card className="border-zinc-200 dark:border-zinc-800 shadow-sm">
          <CardContent className="p-4 space-y-2">
            <div className="flex items-center justify-between text-xs text-zinc-500">
              <span>Carrier Rate Limit</span>
              <Zap className="h-4 w-4 text-blue-500" />
            </div>
            <div className="text-2xl font-bold font-mono text-zinc-900 dark:text-zinc-50">
              {quota.rateLimitPerMin} req / min
            </div>
            <p className="text-[11px] text-zinc-500">
              Automatic exponential backoff with provider quota protection.
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Enrichment Results Banner */}
      {enrichmentResults.length > 0 && (
        <div className="p-3.5 rounded-lg border border-purple-200 dark:border-purple-900 bg-purple-50/60 dark:bg-purple-950/30 space-y-2 animate-in fade-in duration-200">
          <div className="flex items-center justify-between text-xs text-purple-900 dark:text-purple-200 font-semibold">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-purple-600" />
              <span>
                Successfully Enriched {enrichmentResults.length} Contact Records
              </span>
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setEnrichmentResults([])}
              className="h-6 text-[10px]"
            >
              Dismiss
            </Button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {enrichmentResults.map((r) => (
              <div
                key={r.contactId}
                className="p-2.5 rounded bg-white dark:bg-zinc-900 border border-purple-100 dark:border-purple-900/60 text-xs font-mono"
              >
                <div className="flex justify-between items-center text-[11px] font-bold text-zinc-800 dark:text-zinc-200">
                  <span>{r.enrichedData?.title || 'Decision Maker'}</span>
                  <Badge variant="outline" className="bg-emerald-50 text-emerald-700 text-[9px]">
                    Match {r.matchScore}%
                  </Badge>
                </div>
                <div className="text-primary truncate mt-0.5">{r.enrichedData?.email}</div>
                <div className="text-zinc-500 text-[10px] flex gap-2 mt-1">
                  <span>{r.enrichedData?.companyHeadcount}</span>
                  <span>·</span>
                  <span>{r.enrichedData?.estimatedRevenue}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Contacts Table */}
      <Card className="border-zinc-200 dark:border-zinc-800 shadow-sm">
        <CardHeader className="pb-3 border-b border-zinc-200 dark:border-zinc-800">
          <div className="flex items-center justify-between">
            <CardTitle className="text-sm font-semibold">Contacts Requiring B2B Enrichment</CardTitle>
            <div className="text-xs text-zinc-500 font-mono">
              Selected: <strong>{selectedIds.length}</strong> of {contactList.length}
            </div>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left border-collapse">
              <thead>
                <tr className="border-b border-zinc-200 dark:border-zinc-800 bg-zinc-50/75 dark:bg-zinc-900/50 text-zinc-500 font-mono uppercase text-[10px]">
                  <th className="py-2.5 px-4 w-10 text-center">
                    <input
                      type="checkbox"
                      checked={selectedIds.length === contactList.length && contactList.length > 0}
                      onChange={handleSelectAll}
                      className="rounded accent-primary"
                    />
                  </th>
                  <th className="py-2.5 px-4">Contact & Company</th>
                  <th className="py-2.5 px-4">Designation</th>
                  <th className="py-2.5 px-4">Phone Number</th>
                  <th className="py-2.5 px-4">Corporate Email</th>
                  <th className="py-2.5 px-4">Enrichment Need</th>
                  <th className="py-2.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                {contactList.map((contact) => {
                  const isSelected = selectedIds.includes(contact.id);
                  return (
                    <tr
                      key={contact.id}
                      className={`hover:bg-zinc-50/50 dark:hover:bg-zinc-900/30 transition-colors ${
                        isSelected ? 'bg-primary/5 dark:bg-primary/10' : ''
                      }`}
                    >
                      <td className="py-3 px-4 text-center">
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => handleToggleSelect(contact.id)}
                          className="rounded accent-primary"
                        />
                      </td>

                      <td className="py-3 px-4">
                        <div className="font-semibold text-zinc-900 dark:text-zinc-100">
                          {contact.name}
                        </div>
                        <div className="text-[11px] text-zinc-500 flex items-center gap-1 mt-0.5 font-mono">
                          <Building2 className="h-3 w-3 shrink-0" />
                          <span>{contact.companyName || 'Independent Enterprise'}</span>
                          {contact.city && <span>({contact.city})</span>}
                        </div>
                      </td>

                      <td className="py-3 px-4 text-zinc-700 dark:text-zinc-300">
                        {contact.designation || <span className="italic text-zinc-400">Unspecified</span>}
                      </td>

                      <td className="py-3 px-4 font-mono text-zinc-700 dark:text-zinc-300">
                        {contact.phone || <span className="text-red-500 font-sans">Missing</span>}
                      </td>

                      <td className="py-3 px-4 font-mono text-zinc-700 dark:text-zinc-300">
                        {contact.email ? (
                          <span className="text-zinc-900 dark:text-zinc-100">{contact.email}</span>
                        ) : (
                          <span className="text-red-500 font-sans">Missing Email</span>
                        )}
                      </td>

                      <td className="py-3 px-4">
                        {contact.needsEmail ? (
                          <Badge variant="outline" className="bg-amber-50 text-amber-700 border-amber-300 text-[10px]">
                            Needs Email
                          </Badge>
                        ) : (
                          <Badge variant="outline" className="bg-emerald-50 text-emerald-700 border-emerald-300 text-[10px]">
                            Verified
                          </Badge>
                        )}
                      </td>

                      <td className="py-3 px-4 text-right">
                        <Link href={`/contacts/${contact.id}`}>
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-7 px-2 text-xs gap-1 text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100"
                          >
                            <ExternalLink className="h-3 w-3" />
                            Profile
                          </Button>
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
