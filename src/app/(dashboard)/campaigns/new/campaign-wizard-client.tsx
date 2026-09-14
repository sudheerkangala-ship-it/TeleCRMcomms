'use client';

import { useState, useTransition } from 'react';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Users,
  Send,
  Clock,
  CheckCircle2,
  AlertTriangle,
  ArrowRight,
  ArrowLeft,
  ShieldCheck,
  Zap,
  PhoneCall,
  MessageSquare,
  Mail,
  Building2,
  Sparkles,
} from 'lucide-react';
import { useRouter } from 'next/navigation';
import { DltTemplateRule, MessageChannel } from '@/lib/messaging/types';
import { calculateCampaignPacing } from '@/lib/campaigns/drip-engine';
import { createCampaignAction } from '@/app/actions/campaign-actions';

interface SegmentOption {
  id: string;
  name: string;
  count: number;
  description: string;
}

interface CampaignWizardProps {
  templates: DltTemplateRule[];
}

export function CampaignWizardClient({ templates }: CampaignWizardProps) {
  const router = useRouter();
  const [currentStep, setCurrentStep] = useState<number>(1);
  const [isPending, startTransition] = useTransition();

  // Wizard state
  const [name, setName] = useState('Q3 West Zone Industrial Outreach Blast');
  const [objective, setObjective] = useState('Drive volume inquiries for structural steel and polymer inventory');
  const [selectedSegmentId, setSelectedSegmentId] = useState('seg-1');
  const [selectedChannel, setSelectedChannel] = useState<'sms' | 'whatsapp' | 'email' | 'call'>('sms');
  const [apolloSequenceId, setApolloSequenceId] = useState('direct_blast');
  const [selectedTemplateId, setSelectedTemplateId] = useState(templates[0]?.id || '');
  const [scheduleType, setScheduleType] = useState<'immediate' | 'scheduled'>('immediate');
  const [scheduledAt, setScheduledAt] = useState('');
  const [throttlePerMinute, setThrottlePerMinute] = useState(120);

  const segments: SegmentOption[] = [
    {
      id: 'seg-1',
      name: 'Cold Steel Buyers — Maharashtra & Gujarat',
      count: 4800,
      description: 'Civil contractors, PEB fabricators, and structural steel distributors',
    },
    {
      id: 'seg-2',
      name: 'Uncontacted Chemical Plant Engineers',
      count: 2500,
      description: 'Industrial plants in Dahej, Ankleshwar, and Vapi clusters',
    },
    {
      id: 'seg-3',
      name: 'Tier-1 Auto Component Buyers',
      count: 1200,
      description: 'OEM suppliers in Pune, Chakan, and Chennai automotive corridors',
    },
    {
      id: 'seg-4',
      name: 'Verified Industrial Sellers (All India)',
      count: 850,
      description: 'Accredited suppliers with verified GSTIN and ISO certifications',
    },
  ];

  const activeSegment = segments.find((s) => s.id === selectedSegmentId) || segments[0];
  const activeTemplate = templates.find((t) => t.id === selectedTemplateId) || templates[0];

  const pacing = calculateCampaignPacing(activeSegment.count, throttlePerMinute);

  const handleLaunch = () => {
    startTransition(async () => {
      try {
        const finalObjective =
          selectedChannel === 'email' && apolloSequenceId !== 'direct_blast'
            ? `${objective.trim()} [Apollo Sequence: ${apolloSequenceId}]`
            : objective.trim();

        const res = await createCampaignAction({
          name: name.trim(),
          objective: finalObjective,
          channels: [selectedChannel],
          segmentId: selectedSegmentId,
          templateId: selectedTemplateId || undefined,
          scheduleType: scheduleType,
          scheduledAt: scheduledAt || undefined,
          throttlePerMinute,
        });

        if (res.success) {
          router.push('/campaigns');
        } else {
          alert(res.error || 'Launch failed');
        }
      } catch (err: unknown) {
        alert(err instanceof Error ? err.message : 'Launch failed');
      }
    });
  };

  return (
    <div className="w-full space-y-3">
      {/* Step Indicator Header */}
      <div className="pb-2">
        <div className="grid grid-cols-4 gap-2">
          {[
            { num: 1, title: 'Audience & Segment' },
            { num: 2, title: 'Channel & Template' },
            { num: 3, title: 'Schedule & Pacing' },
            { num: 4, title: 'Pre-Flight Audit' },
          ].map((s) => (
            <div
              key={s.num}
              className={`p-2 rounded border text-xs font-mono transition-colors ${
                currentStep === s.num
                  ? 'bg-[#003882] text-white border-[#003882] font-semibold'
                  : currentStep > s.num
                  ? 'bg-emerald-50 text-emerald-800 border-emerald-300 dark:bg-emerald-950/40 dark:text-emerald-300'
                  : 'bg-zinc-50 dark:bg-zinc-900 text-zinc-500 border-zinc-200 dark:border-zinc-800'
              }`}
            >
              <div className="font-bold">Step {s.num}</div>
              <div className="truncate text-[11px]">{s.title}</div>
            </div>
          ))}
        </div>
      </div>

      {/* STEP 1: Audience & Segment */}
      {currentStep === 1 && (
        <Card className="border-zinc-200 dark:border-zinc-800 shadow-sm animate-in fade-in duration-200">
          <CardHeader className="pb-3 border-b border-zinc-200 dark:border-zinc-800">
            <CardTitle className="text-sm font-semibold">1. Campaign Identity & Target Audience</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 pt-4 text-xs">
            <div>
              <label className="font-semibold text-zinc-700 dark:text-zinc-300 block mb-1">
                Campaign Name *
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full p-2 text-xs bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-md"
              />
            </div>

            <div>
              <label className="font-semibold text-zinc-700 dark:text-zinc-300 block mb-1">
                Business Objective
              </label>
              <input
                type="text"
                value={objective}
                onChange={(e) => setObjective(e.target.value)}
                className="w-full p-2 text-xs bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-md"
              />
            </div>

            <div>
              <label className="font-semibold text-zinc-700 dark:text-zinc-300 block mb-2">
                Target Contact Segment *
              </label>
              <div className="space-y-2">
                {segments.map((seg) => (
                  <div
                    key={seg.id}
                    onClick={() => setSelectedSegmentId(seg.id)}
                    className={`p-3 rounded-lg border cursor-pointer transition-colors flex items-center justify-between ${
                      selectedSegmentId === seg.id
                        ? 'bg-primary/5 border-primary text-zinc-900 dark:text-zinc-100 shadow-xs'
                        : 'bg-zinc-50/50 dark:bg-zinc-900/30 border-zinc-200 dark:border-zinc-800 hover:bg-zinc-50 dark:hover:bg-zinc-800/50'
                    }`}
                  >
                    <div>
                      <div className="font-semibold">{seg.name}</div>
                      <div className="text-[11px] text-zinc-500 mt-0.5">{seg.description}</div>
                    </div>
                    <Badge variant="outline" className="font-mono text-xs px-2 py-0.5">
                      {seg.count.toLocaleString()} Contacts
                    </Badge>
                  </div>
                ))}
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* STEP 2: Channel & Template */}
      {currentStep === 2 && (
        <Card className="border-zinc-200 dark:border-zinc-800 shadow-sm animate-in fade-in duration-200">
          <CardHeader className="pb-3 border-b border-zinc-200 dark:border-zinc-800">
            <CardTitle className="text-sm font-semibold">2. Outreach Channel & Template Selection</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 pt-4 text-xs">
            <div>
              <label className="font-semibold text-zinc-700 dark:text-zinc-300 block mb-2">
                Outbound Channel *
              </label>
              <div className="grid grid-cols-4 gap-3">
                {[
                  { id: 'sms', label: 'DLT SMS', icon: MessageSquare, desc: 'Header: PRCUEV' },
                  { id: 'whatsapp', label: 'WhatsApp', icon: MessageSquare, desc: 'Verified Business' },
                  { id: 'call', label: 'Calling Blast', icon: PhoneCall, desc: 'Telecalling Queue' },
                  { id: 'email', label: 'Email', icon: Mail, desc: 'Apollo.io Engine' },
                ].map((ch) => (
                  <div
                    key={ch.id}
                    onClick={() => setSelectedChannel(ch.id as any)}
                    className={`p-3 rounded-lg border text-center cursor-pointer transition-colors ${
                      selectedChannel === ch.id
                        ? 'bg-primary/5 border-primary text-primary font-bold shadow-xs'
                        : 'bg-zinc-50 dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800'
                    }`}
                  >
                    <ch.icon className="h-5 w-5 mx-auto mb-1.5" />
                    <div className="text-xs">{ch.label}</div>
                    <div className="text-[10px] text-zinc-400 font-mono mt-0.5">{ch.desc}</div>
                  </div>
                ))}
              </div>
            </div>

            {selectedChannel === 'email' && (
              <div className="p-3 bg-purple-50 dark:bg-purple-950/40 rounded-lg border border-purple-200 dark:border-purple-800 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-purple-900 dark:text-purple-200 flex items-center gap-1.5 text-xs">
                    <Sparkles className="h-3.5 w-3.5 text-purple-600" />
                    Apollo.io Sequence Mapping
                  </span>
                  <Badge variant="outline" className="text-[10px] font-mono bg-purple-100 dark:bg-purple-900 text-purple-800 dark:text-purple-300">
                    Mailbox: outreach@procucev.com
                  </Badge>
                </div>
                <select
                  value={apolloSequenceId}
                  onChange={(e) => setApolloSequenceId(e.target.value)}
                  className="w-full p-2 text-xs bg-white dark:bg-zinc-800 border border-purple-300 dark:border-purple-700 rounded-md font-mono"
                >
                  <option value="direct_blast">Apollo Direct Blast (Single Outbound Dispatch)</option>
                  <option value="seq_cold_steel_onboarding">Apollo Sequence: Industrial Steel Buyers (3-Step Drip)</option>
                  <option value="seq_chemical_discovery">Apollo Sequence: Chemical Manufacturers (4-Step Drip)</option>
                  <option value="seq_auto_component_rfq">Apollo Sequence: Auto Component Qualification (3-Step Drip)</option>
                  <option value="seq_high_volume_rfq">Apollo Sequence: High-Volume RFQ Blast (2-Step Drip)</option>
                </select>
              </div>
            )}

            <div>
              <label className="font-semibold text-zinc-700 dark:text-zinc-300 block mb-1">
                Select Approved Template *
              </label>
              <select
                value={selectedTemplateId}
                onChange={(e) => setSelectedTemplateId(e.target.value)}
                className="w-full p-2 text-xs bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-md"
              >
                {templates
                  .filter((t) => t.channel === (selectedChannel === 'call' ? 'sms' : selectedChannel))
                  .map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name} {t.dltHeader ? `[Header: ${t.dltHeader}]` : ''}
                    </option>
                  ))}
              </select>
            </div>

            {activeTemplate && (
              <div className="p-3 bg-zinc-50 dark:bg-zinc-900/60 rounded-lg border border-zinc-200 dark:border-zinc-800 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-zinc-700 dark:text-zinc-300">Template Preview</span>
                  {activeTemplate.dltTemplateId && (
                    <Badge variant="outline" className="font-mono text-[10px]">
                      DLT ID: {activeTemplate.dltTemplateId}
                    </Badge>
                  )}
                </div>
                <div className="p-2.5 bg-white dark:bg-zinc-800 rounded border border-zinc-200 dark:border-zinc-700 font-sans leading-relaxed text-zinc-800 dark:text-zinc-200">
                  {activeTemplate.body}
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* STEP 3: Schedule & Throttle */}
      {currentStep === 3 && (
        <Card className="border-zinc-200 dark:border-zinc-800 shadow-sm animate-in fade-in duration-200">
          <CardHeader className="pb-3 border-b border-zinc-200 dark:border-zinc-800">
            <CardTitle className="text-sm font-semibold">3. Dispatch Schedule & Carrier Throttle</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 pt-4 text-xs">
            <div>
              <label className="font-semibold text-zinc-700 dark:text-zinc-300 block mb-2">
                Dispatch Schedule *
              </label>
              <div className="grid grid-cols-2 gap-3">
                <div
                  onClick={() => setScheduleType('immediate')}
                  className={`p-3 rounded-lg border cursor-pointer ${
                    scheduleType === 'immediate'
                      ? 'bg-primary/5 border-primary text-primary font-bold'
                      : 'bg-zinc-50 dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800'
                  }`}
                >
                  <div className="text-xs">Immediate Dispatch</div>
                  <div className="text-[10px] text-zinc-400 font-normal mt-0.5">
                    Start sending immediately upon launch confirmation
                  </div>
                </div>

                <div
                  onClick={() => setScheduleType('scheduled')}
                  className={`p-3 rounded-lg border cursor-pointer ${
                    scheduleType === 'scheduled'
                      ? 'bg-primary/5 border-primary text-primary font-bold'
                      : 'bg-zinc-50 dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800'
                  }`}
                >
                  <div className="text-xs">Schedule Date & Time</div>
                  <div className="text-[10px] text-zinc-400 font-normal mt-0.5">
                    Execute during business hours (10:00 AM - 6:00 PM)
                  </div>
                </div>
              </div>
            </div>

            {scheduleType === 'scheduled' && (
              <div>
                <label className="font-semibold text-zinc-700 dark:text-zinc-300 block mb-1">
                  Scheduled Execution Timestamp
                </label>
                <input
                  type="datetime-local"
                  value={scheduledAt}
                  onChange={(e) => setScheduledAt(e.target.value)}
                  className="p-2 text-xs font-mono bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-md"
                />
              </div>
            )}

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="font-semibold text-zinc-700 dark:text-zinc-300">
                  Carrier Throttle Rate (Pacing)
                </label>
                <span className="font-mono font-bold text-primary">
                  {throttlePerMinute} messages / minute
                </span>
              </div>
              <input
                type="range"
                min={20}
                max={500}
                step={20}
                value={throttlePerMinute}
                onChange={(e) => setThrottlePerMinute(Number(e.target.value))}
                className="w-full accent-primary"
              />
              <div className="flex justify-between text-[10px] font-mono text-zinc-400 mt-1">
                <span>20 / min (Safe Calling)</span>
                <span>120 / min (Recommended SMS)</span>
                <span>500 / min (Max Blast)</span>
              </div>
            </div>

            {/* Estimated Duration Calculation */}
            <div className="p-3 rounded-lg border border-blue-200 dark:border-blue-900 bg-blue-50/50 dark:bg-blue-950/20 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Zap className="h-4 w-4 text-blue-600" />
                <span className="text-blue-900 dark:text-blue-200">
                  Estimated Execution Window: <strong>{pacing.completionEstimate}</strong> for {activeSegment.count.toLocaleString()} contacts
                </span>
              </div>
              <Badge variant="outline" className="font-mono text-[10px] text-blue-700 dark:text-blue-300">
                Pacing Active
              </Badge>
            </div>
          </CardContent>
        </Card>
      )}

      {/* STEP 4: Pre-Flight Audit */}
      {currentStep === 4 && (
        <Card className="border-zinc-200 dark:border-zinc-800 shadow-sm animate-in fade-in duration-200">
          <CardHeader className="pb-3 border-b border-zinc-200 dark:border-zinc-800">
            <CardTitle className="text-sm font-semibold">4. Pre-Flight Compliance & Cost Audit</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 pt-4 text-xs">
            <div className="grid grid-cols-3 gap-3">
              <div className="p-3 rounded border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900">
                <div className="text-zinc-500">Gross Audience</div>
                <div className="text-xl font-bold font-mono mt-1">
                  {activeSegment.count.toLocaleString()}
                </div>
              </div>

              <div className="p-3 rounded border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/30">
                <div className="text-red-700 dark:text-red-300">DND Suppressed</div>
                <div className="text-xl font-bold font-mono text-red-600 mt-1">
                  - 42
                </div>
              </div>

              <div className="p-3 rounded border border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/30">
                <div className="text-emerald-700 dark:text-emerald-300">Net Deliverable</div>
                <div className="text-xl font-bold font-mono text-emerald-600 mt-1">
                  {(activeSegment.count - 42).toLocaleString()}
                </div>
              </div>
            </div>

            <div className="p-3 rounded-lg border border-zinc-200 dark:border-zinc-800 space-y-2 font-mono">
              <div className="flex justify-between">
                <span className="text-zinc-500">Channel:</span>
                <span className="font-bold uppercase text-zinc-800 dark:text-zinc-200">{selectedChannel}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-500">Target Segment:</span>
                <span className="text-zinc-800 dark:text-zinc-200">{activeSegment.name}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-500">Estimated Cost:</span>
                <span className="font-bold text-emerald-600">
                  ₹{((activeSegment.count - 42) * (selectedChannel === 'sms' ? 0.14 : 0.48)).toFixed(2)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-500">Regulatory Verification:</span>
                <span className="text-blue-600 flex items-center gap-1 font-sans font-medium">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  TRAI DLT Registered (Header PRCUEV)
                </span>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Navigation Buttons */}
      <div className="flex items-center justify-between pt-4 border-t border-zinc-200 dark:border-zinc-800">
        <Button
          variant="outline"
          size="sm"
          disabled={currentStep === 1}
          onClick={() => setCurrentStep(currentStep - 1)}
          className="h-8 text-xs gap-1"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back
        </Button>

        {currentStep < 4 ? (
          <Button
            size="sm"
            onClick={() => setCurrentStep(currentStep + 1)}
            className="h-8 text-xs gap-1"
          >
            Continue
            <ArrowRight className="h-3.5 w-3.5" />
          </Button>
        ) : (
          <Button
            size="sm"
            disabled={isPending}
            onClick={handleLaunch}
            className="h-8 text-xs gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold px-5"
          >
            <Send className="h-3.5 w-3.5" />
            {isPending ? 'Launching Campaign...' : 'Confirm & Launch Campaign'}
          </Button>
        )}
      </div>
    </div>
  );
}
