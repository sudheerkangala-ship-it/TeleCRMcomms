'use client';

import { useState } from 'react';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  GitBranch,
  PhoneCall,
  MessageSquare,
  Mail,
  Clock,
  ArrowDown,
  CheckCircle2,
  Play,
  Users,
  AlertCircle,
  Plus,
} from 'lucide-react';
import { DripSequence, DripStep } from '@/lib/campaigns/drip-engine';

interface DripsClientProps {
  initialSequences: DripSequence[];
}

export function DripsClient({ initialSequences }: DripsClientProps) {
  const [sequences, setSequences] = useState<DripSequence[]>(initialSequences);
  const [selectedSequenceId, setSelectedSequenceId] = useState<string>(initialSequences[0]?.id || '');

  const activeSequence = sequences.find((s) => s.id === selectedSequenceId) || sequences[0];

  const getChannelIcon = (channel: string) => {
    switch (channel) {
      case 'call':
        return <PhoneCall className="h-4 w-4 text-amber-500" />;
      case 'whatsapp':
        return <MessageSquare className="h-4 w-4 text-emerald-500" />;
      case 'sms':
        return <MessageSquare className="h-4 w-4 text-blue-500" />;
      case 'email':
        return <Mail className="h-4 w-4 text-purple-500" />;
      default:
        return <GitBranch className="h-4 w-4 text-zinc-400" />;
    }
  };

  return (
    <div className="w-full space-y-3">
      {/* Header */}
      <div className="flex items-center justify-between gap-2.5">
        <Badge variant="outline" className="text-[10px] uppercase font-mono tracking-wider bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400 border-emerald-300 dark:border-emerald-800">
          Flow Engine Active
        </Badge>

        <div className="flex items-center gap-2">
          <Button size="sm" className="h-8 text-xs gap-1.5" disabled>
            <Plus className="h-3.5 w-3.5" />
            Create New Sequence
          </Button>
        </div>
      </div>

      {/* Two Column Layout: Sequence List (4 cols) & Visual Timeline (8 cols) */}
      {sequences.length === 0 || !activeSequence ? (
        <Card className="border-zinc-200 dark:border-zinc-800 shadow-sm p-12 text-center">
          <CardContent className="space-y-3">
            <GitBranch className="h-10 w-10 text-zinc-300 dark:text-zinc-600 mx-auto" />
            <h3 className="text-sm font-bold text-zinc-800 dark:text-zinc-200">
              No Drip Sequences Configured
            </h3>
            <p className="text-xs text-zinc-500 max-w-md mx-auto">
              Multi-touch sequential workflows with automated fallback communication across Voice, WhatsApp, SMS, and Email will appear here.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Sequence List */}
        <div className="lg:col-span-4 space-y-3">
          <div className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 uppercase tracking-wider font-mono">
            Active Sequence Flows ({sequences.length})
          </div>

          <div className="space-y-2">
            {sequences.map((seq) => (
              <Card
                key={seq.id}
                onClick={() => setSelectedSequenceId(seq.id)}
                className={`cursor-pointer transition-all border shadow-sm ${
                  selectedSequenceId === seq.id
                    ? 'border-primary ring-1 ring-primary bg-primary/5 dark:bg-primary/10'
                    : 'border-zinc-200 dark:border-zinc-800 hover:bg-zinc-50 dark:hover:bg-zinc-800/40'
                }`}
              >
                <CardContent className="p-4 space-y-2 text-xs">
                  <div className="flex items-start justify-between">
                    <span className="font-semibold text-zinc-900 dark:text-zinc-100">
                      {seq.name}
                    </span>
                    <Badge variant="outline" className="text-[10px] font-mono bg-emerald-50 text-emerald-700 border-emerald-300">
                      Active
                    </Badge>
                  </div>
                  <p className="text-zinc-500 text-[11px] leading-relaxed line-clamp-2">
                    {seq.description}
                  </p>
                  <div className="flex items-center justify-between pt-2 border-t border-zinc-100 dark:border-zinc-800/80 font-mono text-[10px] text-zinc-400">
                    <span>{seq.steps.length} Sequential Steps</span>
                    <span>{seq.contactsEnrolled} Enrolled</span>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>

        {/* Right: Visual Step Timeline */}
        <div className="lg:col-span-8">
          <Card className="border-zinc-200 dark:border-zinc-800 shadow-sm">
            <CardHeader className="pb-3 border-b border-zinc-200 dark:border-zinc-800">
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle className="text-base font-semibold">{activeSequence.name}</CardTitle>
                  <CardDescription className="text-xs">{activeSequence.description}</CardDescription>
                </div>
                <div className="flex items-center gap-3 font-mono text-xs">
                  <div className="text-right">
                    <div className="text-zinc-500 text-[10px]">Enrollment</div>
                    <div className="font-bold">{activeSequence.contactsEnrolled} Leads</div>
                  </div>
                  <div className="text-right">
                    <div className="text-zinc-500 text-[10px]">Completion Rate</div>
                    <div className="font-bold text-emerald-600">{activeSequence.completionRate}%</div>
                  </div>
                </div>
              </div>
            </CardHeader>

            <CardContent className="p-6">
              <div className="space-y-6">
                {activeSequence.steps.map((step, idx) => (
                  <div key={step.stepNumber} className="relative">
                    {/* Step Card */}
                    <div className="p-4 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50/50 dark:bg-zinc-900/40 flex items-start justify-between gap-4 text-xs">
                      <div className="flex items-start gap-3">
                        <div className="h-8 w-8 rounded-full bg-white dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 flex items-center justify-center font-mono font-bold shrink-0 mt-0.5 shadow-xs">
                          {step.stepNumber}
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            {getChannelIcon(step.channel)}
                            <span className="font-semibold text-zinc-900 dark:text-zinc-100 text-sm">
                              {step.title}
                            </span>
                            <Badge variant="outline" className="text-[10px] uppercase font-mono">
                              {step.channel}
                            </Badge>
                          </div>

                          {step.templateName && (
                            <div className="text-[11px] text-zinc-500 mt-1">
                              Template: <span className="font-medium text-zinc-700 dark:text-zinc-300">{step.templateName}</span>
                            </div>
                          )}

                          <div className="flex items-center gap-3 mt-2 text-[11px] font-mono text-zinc-500">
                            <span className="flex items-center gap-1">
                              <Clock className="h-3 w-3" />
                              {step.delayHours === 0 ? 'Immediate Trigger' : `Wait ${step.delayHours} hours`}
                            </span>
                            <span>·</span>
                            <span className="text-primary font-semibold">
                              Condition: {step.condition.replace('_', ' ')}
                            </span>
                          </div>
                        </div>
                      </div>

                      <Badge variant="outline" className="bg-zinc-100 text-zinc-700 text-[10px] font-mono shrink-0">
                        Step Active
                      </Badge>
                    </div>

                    {/* Step Connector Line & Down Arrow */}
                    {idx < activeSequence.steps.length - 1 && (
                      <div className="flex flex-col items-center my-1.5">
                        <div className="h-4 w-0.5 bg-zinc-300 dark:bg-zinc-700" />
                        <ArrowDown className="h-3.5 w-3.5 text-zinc-400 -my-0.5" />
                        <div className="h-2 w-0.5 bg-zinc-300 dark:bg-zinc-700" />
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
      )}
    </div>
  );
}
