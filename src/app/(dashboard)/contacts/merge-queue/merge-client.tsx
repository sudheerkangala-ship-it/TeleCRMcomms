'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import {
  GitMerge,
  Check,
  X,
  ArrowRight,
  Building2,
  Phone,
  Mail,
  MapPin,
  CheckCircle2,
  Sparkles,
  Upload,
} from 'lucide-react';
import Link from 'next/link';
import { CandidatePair, resolveMergePairAction } from '@/app/actions/contact-actions';
import { toast } from 'sonner';

interface MergeQueueClientProps {
  initialPairs?: CandidatePair[];
}

export function MergeQueueClient({ initialPairs = [] }: MergeQueueClientProps) {
  const [pairs, setPairs] = useState<CandidatePair[]>(initialPairs);
  const [actionNotice, setActionNotice] = useState<string | null>(null);
  const [resolvingId, setResolvingId] = useState<string | null>(null);

  const handleResolve = async (
    pair: CandidatePair,
    action: 'merged' | 'kept_separate' | 'discarded'
  ) => {
    setResolvingId(pair.id);
    try {
      const res = await resolveMergePairAction(pair.id, pair.incoming.id, pair.existing.id, action);
      if (res.success) {
        setPairs((prev) => prev.filter((p) => p.id !== pair.id));
        const actionLabel =
          action === 'merged'
            ? 'Candidate merged into master contact record.'
            : action === 'kept_separate'
            ? 'Candidate marked as distinct verified contact.'
            : 'Candidate discarded from queue.';
        setActionNotice(actionLabel);
        toast.success(actionLabel);
        setTimeout(() => setActionNotice(null), 4000);
      } else {
        toast.error(res.error || 'Failed to process candidate resolution');
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Error resolving candidate pair';
      toast.error(msg);
    } finally {
      setResolvingId(null);
    }
  };

  return (
    <div className="space-y-3 w-full">
      <div className="flex items-center justify-between">
        <Badge variant="purple" className="flex items-center gap-1.5">
          <GitMerge className="w-3.5 h-3.5" />
          {pairs.length} {pairs.length === 1 ? 'Duplicate Candidate' : 'Duplicate Candidates'}
        </Badge>
        <Link href="/contacts">
          <Button variant="outline" size="sm" className="text-xs">
            Back to Contacts
          </Button>
        </Link>
      </div>

      {actionNotice && (
        <div className="p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-800 dark:text-emerald-200 flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
          <span>{actionNotice}</span>
        </div>
      )}

      {pairs.length === 0 ? (
        <Card className="text-center py-12 border-dashed border-zinc-300 dark:border-zinc-700 bg-zinc-50/50 dark:bg-zinc-900/30">
          <CardContent className="space-y-3 max-w-md mx-auto">
            <div className="h-12 w-12 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-zinc-900 dark:text-zinc-100">
                Zero Duplicate Conflicts Detected
              </h3>
              <p className="text-xs text-zinc-500 mt-1">
                All indexed contacts in the database have verified distinct phone numbers, emails, and entity pairings. When new CSV imports or API webhooks arrive with potential match overlaps, candidate pairs will be staged here for manual review.
              </p>
            </div>
            <div className="flex items-center justify-center gap-2 pt-2">
              <Link href="/contacts/import">
                <Button size="sm" className="h-8 text-xs gap-1.5">
                  <Upload className="h-3.5 w-3.5" />
                  Import Contacts
                </Button>
              </Link>
              <Link href="/contacts">
                <Button size="sm" variant="outline" className="h-8 text-xs">
                  View Contacts Grid
                </Button>
              </Link>
            </div>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {pairs.map((pair) => (
            <Card key={pair.id} className="overflow-hidden shadow-sm border-zinc-200 dark:border-zinc-800">
              <CardHeader className="bg-zinc-50/75 dark:bg-zinc-900/50 py-2.5 px-4 flex flex-row items-center justify-between border-b border-zinc-200 dark:border-zinc-800">
                <div className="flex items-center gap-2">
                  <Badge variant="outline" className="font-mono text-[10px] bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/40 dark:text-blue-400">
                    {pair.matchScore}% Confidence
                  </Badge>
                  <span className="text-xs text-zinc-600 dark:text-zinc-400 font-medium">
                    {pair.matchReason}
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={resolvingId === pair.id}
                    onClick={() => handleResolve(pair, 'discarded')}
                    className="h-7 text-[11px] text-zinc-500 hover:text-zinc-700 gap-1"
                  >
                    <X className="w-3 h-3" />
                    Discard
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={resolvingId === pair.id}
                    onClick={() => handleResolve(pair, 'kept_separate')}
                    className="h-7 text-[11px] gap-1"
                  >
                    Keep Separate
                  </Button>
                  <Button
                    size="sm"
                    disabled={resolvingId === pair.id}
                    onClick={() => handleResolve(pair, 'merged')}
                    className="h-7 text-[11px] gap-1 bg-emerald-600 hover:bg-emerald-700 text-white"
                  >
                    <Check className="w-3 h-3" />
                    Merge Into Master
                  </Button>
                </div>
              </CardHeader>
              <CardContent className="p-4 grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Incoming / Duplicate Record */}
                <div className="border border-zinc-200 dark:border-zinc-800 rounded-lg p-3 bg-zinc-50/40 dark:bg-zinc-900/30 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-mono uppercase font-bold text-amber-600 dark:text-amber-400">
                      Incoming Duplicate Record
                    </span>
                  </div>
                  <div className="font-semibold text-xs text-zinc-900 dark:text-zinc-100">
                    {pair.incoming.firstName} {pair.incoming.lastName}
                  </div>
                  <div className="text-xs text-zinc-600 dark:text-zinc-400 space-y-1">
                    <div className="flex items-center gap-1.5">
                      <Building2 className="w-3.5 h-3.5 text-zinc-400" />
                      <span>{pair.incoming.company}</span>
                    </div>
                    <div className="flex items-center gap-1.5 font-mono">
                      <Phone className="w-3.5 h-3.5 text-zinc-400" />
                      <span>{pair.incoming.phone}</span>
                    </div>
                    {pair.incoming.email && (
                      <div className="flex items-center gap-1.5 font-mono">
                        <Mail className="w-3.5 h-3.5 text-zinc-400" />
                        <span>{pair.incoming.email}</span>
                      </div>
                    )}
                    {(pair.incoming.city || pair.incoming.state) && (
                      <div className="flex items-center gap-1.5">
                        <MapPin className="w-3.5 h-3.5 text-zinc-400" />
                        <span>
                          {[pair.incoming.city, pair.incoming.state].filter(Boolean).join(', ')}
                        </span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Existing Master Record */}
                <div className="border border-zinc-200 dark:border-zinc-800 rounded-lg p-3 bg-zinc-50/40 dark:bg-zinc-900/30 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-mono uppercase font-bold text-blue-600 dark:text-blue-400">
                      Existing Master Record
                    </span>
                    {pair.existing.ownerName && (
                      <span className="text-[10px] text-zinc-500 font-mono">
                        Owner: {pair.existing.ownerName}
                      </span>
                    )}
                  </div>
                  <div className="font-semibold text-xs text-zinc-900 dark:text-zinc-100">
                    {pair.existing.firstName} {pair.existing.lastName}
                  </div>
                  <div className="text-xs text-zinc-600 dark:text-zinc-400 space-y-1">
                    <div className="flex items-center gap-1.5">
                      <Building2 className="w-3.5 h-3.5 text-zinc-400" />
                      <span>{pair.existing.company}</span>
                    </div>
                    <div className="flex items-center gap-1.5 font-mono">
                      <Phone className="w-3.5 h-3.5 text-zinc-400" />
                      <span>{pair.existing.phone}</span>
                    </div>
                    {pair.existing.email && (
                      <div className="flex items-center gap-1.5 font-mono">
                        <Mail className="w-3.5 h-3.5 text-zinc-400" />
                        <span>{pair.existing.email}</span>
                      </div>
                    )}
                    {(pair.existing.city || pair.existing.state) && (
                      <div className="flex items-center gap-1.5">
                        <MapPin className="w-3.5 h-3.5 text-zinc-400" />
                        <span>
                          {[pair.existing.city, pair.existing.state].filter(Boolean).join(', ')}
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
