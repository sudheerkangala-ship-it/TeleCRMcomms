'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { GitMerge, Check, X, ArrowRight, Building2, Phone, Mail, MapPin } from 'lucide-react';
import Link from 'next/link';

interface CandidatePair {
  id: string;
  matchScore: number;
  matchReason: string;
  incoming: {
    firstName: string;
    lastName: string;
    phone: string;
    email?: string;
    company: string;
    city?: string;
    state?: string;
  };
  existing: {
    id: string;
    firstName: string;
    lastName: string;
    phone: string;
    email?: string;
    company: string;
    city?: string;
    state?: string;
    ownerName?: string;
  };
}

const INITIAL_QUEUE_PAIRS: CandidatePair[] = [
  {
    id: 'merge-1',
    matchScore: 92,
    matchReason: 'High similarity on normalized company name and full name',
    incoming: {
      firstName: 'Rajesh',
      lastName: 'Sharma',
      phone: '+91 98200 11223',
      email: 'r.sharma@tataengineering.com',
      company: 'Tata Engineering Works Pvt. Ltd.',
      city: 'Pune',
      state: 'Maharashtra',
    },
    existing: {
      id: 'existing-c-1',
      firstName: 'Rajesh',
      lastName: 'Sharma',
      phone: '+91 98200 11223',
      email: 'rajesh.sharma@tataengineering.com',
      company: 'Tata Engineering Works',
      city: 'Pune',
      state: 'Maharashtra',
      ownerName: 'Neha Patel (Caller)',
    },
  },
  {
    id: 'merge-2',
    matchScore: 84,
    matchReason: 'Fuzzy match on company "Gujarat Polymers" with same mobile',
    incoming: {
      firstName: 'Vikram',
      lastName: 'Patel',
      phone: '+91 98200 44556',
      email: 'vikram.p@gujaratplastics.in',
      company: 'Gujarat Polymers & Plastics LLP',
      city: 'Surat',
      state: 'Gujarat',
    },
    existing: {
      id: 'existing-c-2',
      firstName: 'Vikram',
      lastName: 'Patel',
      phone: '+91 98200 44556',
      email: 'v.patel@gujaratpolymers.com',
      company: 'Gujarat Polymers Limited',
      city: 'Ahmedabad',
      state: 'Gujarat',
      ownerName: 'Unassigned',
    },
  },
];

export function MergeQueueClient() {
  const [pairs, setPairs] = useState<CandidatePair[]>(INITIAL_QUEUE_PAIRS);
  const [actionNotice, setActionNotice] = useState<string | null>(null);

  const handleResolve = (pairId: string, action: 'merged' | 'kept_separate' | 'discarded') => {
    setPairs(pairs.filter((p) => p.id !== pairId));
    setActionNotice(`Candidate pair successfully ${action}.`);
    setTimeout(() => setActionNotice(null), 3000);
  };

  return (
    <div className="space-y-3 w-full">
      <div className="flex items-center justify-between">
        <Badge variant="purple" className="flex items-center gap-1.5">
          <GitMerge className="w-3.5 h-3.5" />
          {pairs.length} Pending
        </Badge>
        <Link href="/contacts">
          <Button variant="outline" size="sm" className="text-xs">
            Back to Contacts
          </Button>
        </Link>
      </div>

      {actionNotice && (
        <div className="p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-800 dark:text-emerald-200">
          {actionNotice}
        </div>
      )}

      {pairs.length === 0 ? (
        <Card className="text-center py-12">
          <CardContent className="space-y-2">
            <Check className="w-8 h-8 text-emerald-500 mx-auto" />
            <h3 className="text-sm font-bold text-zinc-800 dark:text-zinc-200">
              Merge Review Queue is Clean!
            </h3>
            <p className="text-xs text-zinc-500">
              All potential duplicates and fuzzy matches have been resolved.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {pairs.map((pair) => (
            <Card key={pair.id} className="overflow-hidden">
              <CardHeader className="bg-zinc-50/50 dark:bg-zinc-900/40 py-2.5 px-4 flex flex-row items-center justify-between border-b border-zinc-200 dark:border-zinc-800">
                <div className="flex items-center gap-2">
                  <Badge variant="purple">{pair.matchScore}% Match Score</Badge>
                  <span className="text-xs text-zinc-500 font-medium">
                    {pair.matchReason}
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => handleResolve(pair.id, 'discarded')}
                    className="h-7 text-xs text-zinc-600 hover:text-red-600"
                  >
                    Discard Incoming
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => handleResolve(pair.id, 'kept_separate')}
                    className="h-7 text-xs"
                  >
                    Keep Both
                  </Button>
                  <Button
                    size="sm"
                    onClick={() => handleResolve(pair.id, 'merged')}
                    className="h-7 text-xs bg-purple-600 hover:bg-purple-700 text-white flex items-center gap-1"
                  >
                    <GitMerge className="w-3 h-3" />
                    Merge Into Existing
                  </Button>
                </div>
              </CardHeader>

              <CardContent className="p-4 grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                {/* Incoming Candidate */}
                <div className="p-3.5 rounded-lg border border-amber-200 dark:border-amber-900/60 bg-amber-50/30 dark:bg-amber-950/10 space-y-2">
                  <div className="flex items-center justify-between pb-1.5 border-b border-amber-200/60 dark:border-amber-900/40">
                    <span className="font-bold text-amber-900 dark:text-amber-200 text-xs">
                      Incoming Imported Record
                    </span>
                    <Badge variant="warning">New File Row</Badge>
                  </div>

                  <div className="space-y-1 text-zinc-700 dark:text-zinc-300">
                    <div className="font-semibold text-zinc-900 dark:text-zinc-100 text-sm">
                      {pair.incoming.firstName} {pair.incoming.lastName}
                    </div>
                    <div className="flex items-center gap-1.5 text-zinc-600 dark:text-zinc-400">
                      <Building2 className="w-3 h-3 text-zinc-400" />
                      {pair.incoming.company}
                    </div>
                    <div className="flex items-center gap-1.5 font-mono">
                      <Phone className="w-3 h-3 text-zinc-400" />
                      {pair.incoming.phone}
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Mail className="w-3 h-3 text-zinc-400" />
                      {pair.incoming.email || '-'}
                    </div>
                    <div className="flex items-center gap-1.5 text-zinc-500">
                      <MapPin className="w-3 h-3 text-zinc-400" />
                      {pair.incoming.city}, {pair.incoming.state}
                    </div>
                  </div>
                </div>

                {/* Existing Database Contact */}
                <div className="p-3.5 rounded-lg border border-blue-200 dark:border-blue-900/60 bg-blue-50/30 dark:bg-blue-950/10 space-y-2">
                  <div className="flex items-center justify-between pb-1.5 border-b border-blue-200/60 dark:border-blue-900/40">
                    <span className="font-bold text-blue-900 dark:text-blue-200 text-xs">
                      Existing Database Contact
                    </span>
                    <Badge variant="blue">Active Record</Badge>
                  </div>

                  <div className="space-y-1 text-zinc-700 dark:text-zinc-300">
                    <div className="font-semibold text-zinc-900 dark:text-zinc-100 text-sm">
                      {pair.existing.firstName} {pair.existing.lastName}
                    </div>
                    <div className="flex items-center gap-1.5 text-zinc-600 dark:text-zinc-400">
                      <Building2 className="w-3 h-3 text-zinc-400" />
                      {pair.existing.company}
                    </div>
                    <div className="flex items-center gap-1.5 font-mono">
                      <Phone className="w-3 h-3 text-zinc-400" />
                      {pair.existing.phone}
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Mail className="w-3 h-3 text-zinc-400" />
                      {pair.existing.email || '-'}
                    </div>
                    <div className="flex items-center justify-between text-zinc-500">
                      <span className="flex items-center gap-1.5">
                        <MapPin className="w-3 h-3 text-zinc-400" />
                        {pair.existing.city}, {pair.existing.state}
                      </span>
                      <span className="text-[10px] text-zinc-400">
                        Owner: {pair.existing.ownerName}
                      </span>
                    </div>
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
