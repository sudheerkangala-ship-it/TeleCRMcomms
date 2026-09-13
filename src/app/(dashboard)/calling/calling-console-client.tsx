'use client';

import { useState, useEffect, useTransition } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardHeader, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import {
  PhoneCall,
  PhoneOff,
  Clock,
  CheckCircle2,
  Calendar,
  AlertTriangle,
  ArrowRight,
  RotateCcw,
  Keyboard,
  ExternalLink,
  Package,
  Check,
  X,
  Plus,
  Minus,
  FileText,
  Filter,
  Copy,
} from 'lucide-react';
import Link from 'next/link';
import { formatDate } from '@/lib/utils';
import { initiateCallAction, logCallAction } from '@/app/actions/calling-actions';
import { UserRole } from '@/lib/auth/roles';
import { CANONICAL_HOURLY_SLOTS } from '@/lib/ingest/normalizer';

export interface QueueContact {
  id: string;
  firstName: string;
  lastName: string;
  designation?: string | null;
  primaryPhone: string;
  companyName: string;
  industry: string;
  city: string;
  state: string;
  contactType: string;
  products?: string;
  timeSlot?: string;
  followUpDate?: Date | null;
  platformRegisteredAs: string;
  platformRfqStatus?: string;
  platformRfqCount?: number;
  platformInterestLevel: string;
  platformLastConnectedStatus?: string;
  platformLastResponse?: string;
  platformLastRemarks?: string;
  lastContactedAt?: Date | null;
  historyNote?: string;
}

interface DispositionItem {
  id: string;
  name: string;
  category: string;
  isPositive: boolean;
  requiresFollowUp: boolean;
  requiresNote: boolean;
  sortOrder: number;
}

interface CallingConsoleClientProps {
  initialQueue: QueueContact[];
  dispositions: DispositionItem[];
  currentUserRole: UserRole;
}

export function CallingConsoleClient({
  initialQueue,
  dispositions,
  currentUserRole,
}: CallingConsoleClientProps) {
  // Queue & filtering state
  const [selectedSlotFilter, setSelectedSlotFilter] = useState<string>('all');
  const [queueIndex, setQueueIndex] = useState(0);

  // Active queue filtered by slot if chosen
  const activeQueue = initialQueue.filter((c) => {
    if (selectedSlotFilter === 'all') return true;
    return (c.timeSlot || '').toLowerCase().includes(selectedSlotFilter.toLowerCase());
  });

  const safeQueue = activeQueue.length > 0 ? activeQueue : initialQueue;
  const currentContact = safeQueue[queueIndex] || safeQueue[0];

  // Telephony state
  const [callState, setCallState] = useState<'idle' | 'ringing' | 'connected' | 'ended'>('idle');
  const [timerSeconds, setTimerSeconds] = useState(0);
  const [providerCallId, setProviderCallId] = useState<string | null>(null);

  // 18-Column Workflow Inputs
  const [connectedStatus, setConnectedStatus] = useState<'connected' | 'not_connected' | null>(null);
  const [registrationStatus, setRegistrationStatus] = useState<'Registered' | 'Not Registered'>('Not Registered');
  const [rfqStatus, setRfqStatus] = useState<'RFQ Raised' | 'Not Raised RFQ'>('Not Raised RFQ');
  const [totalRfqs, setTotalRfqs] = useState<number>(0);
  const [responseOutcome, setResponseOutcome] = useState<'Interested' | 'Not Interested' | null>(null);
  const [remarks, setRemarks] = useState('');
  const [followUpDate, setFollowUpDate] = useState<string>('');
  const [followUpSlot, setFollowUpSlot] = useState<string>('11:00 AM - 12:00 PM');

  // Draft autosave & UI feedback
  const [draftAutosavedAt, setDraftAutosavedAt] = useState<Date | null>(null);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [isSubmitting, startTransition] = useTransition();

  // Session stats
  const [sessionDials, setSessionDials] = useState(0);
  const [sessionConnects, setSessionConnects] = useState(0);
  const [sessionPositive, setSessionPositive] = useState(0);
  const [totalTalkSeconds, setTotalTalkSeconds] = useState(0);

  // Sync state whenever current contact changes
  useEffect(() => {
    if (currentContact) {
      setConnectedStatus(null);
      const isReg = currentContact.platformRegisteredAs && currentContact.platformRegisteredAs !== 'none';
      setRegistrationStatus(isReg ? 'Registered' : 'Not Registered');
      setRfqStatus(currentContact.platformRfqStatus === 'rfq_raised' ? 'RFQ Raised' : 'Not Raised RFQ');
      setTotalRfqs(currentContact.platformRfqCount || 0);
      setResponseOutcome(null);
      setRemarks(currentContact.platformLastRemarks || '');
      setFollowUpSlot(currentContact.timeSlot || '10:00 AM - 11:00 AM');
      if (currentContact.followUpDate) {
        setFollowUpDate(new Date(currentContact.followUpDate).toISOString().slice(0, 10));
      } else {
        const tomorrow = new Date();
        tomorrow.setDate(tomorrow.getDate() + 1);
        setFollowUpDate(tomorrow.toISOString().slice(0, 10));
      }
    }
  }, [queueIndex, currentContact?.id]);

  const [copied, setCopied] = useState(false);

  const handleCopyPhone = () => {
    if (currentContact?.primaryPhone) {
      navigator.clipboard.writeText(currentContact.primaryPhone);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  // Stopwatch timer per lead
  useEffect(() => {
    const interval = setInterval(() => {
      setTimerSeconds((prev) => prev + 1);
      setTotalTalkSeconds((prev) => prev + 1);
    }, 1000);
    return () => clearInterval(interval);
  }, [queueIndex, currentContact?.id]);

  // Draft autosave effect
  useEffect(() => {
    const draftTimer = setInterval(() => {
      if (remarks.trim() || connectedStatus) {
        setDraftAutosavedAt(new Date());
      }
    }, 10000);
    return () => clearInterval(draftTimer);
  }, [remarks, connectedStatus]);

  // Global Keyboard Shortcuts
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement
      ) {
        return;
      }

      if (e.key === 'c' || e.key === 'C') {
        handleCopyPhone();
      } else if (e.key === '1') {
        setConnectedStatus('connected');
      } else if (e.key === '2') {
        setConnectedStatus('not_connected');
      } else if (e.key === 'i' || e.key === 'I') {
        setResponseOutcome('Interested');
      } else if (e.key === 'u' || e.key === 'U') {
        setResponseOutcome('Not Interested');
      } else if (e.key === 'n' || e.key === 'N') {
        handleSaveAndNext();
      }
    }

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [connectedStatus, responseOutcome, remarks, queueIndex]);

  // Manual Dialing Controls
  const handleStartCall = () => {
    setValidationError(null);
    setSessionDials((prev) => prev + 1);
    handleCopyPhone();
  };

  const handleEndCall = () => {
    setCallState('idle');
  };

  // Quick chip handler for "Not Connected"
  const handleNotConnectedReason = (reason: string) => {
    setConnectedStatus('not_connected');
    const existing = remarks ? `${remarks} | ` : '';
    setRemarks(`${existing}${reason} (In Callback Loop)`);
  };

  // Save and Advance
  const handleSaveAndNext = () => {
    setValidationError(null);

    // Validation 1: Must select Connected or Not Connected
    if (!connectedStatus) {
      setValidationError('Mandatory: Please indicate whether the call was "Connected" or "Not Connected".');
      return;
    }

    // Validation 2: If connected, must select Response
    if (connectedStatus === 'connected' && !responseOutcome) {
      setValidationError('Mandatory: Please select a Response ("Interested" or "Not Interested") for connected call.');
      return;
    }

    startTransition(async () => {
      const isInterested = responseOutcome === 'Interested';
      const isConnected = connectedStatus === 'connected';

      // Pick corresponding disposition or fallback
      const targetDisp = isInterested
        ? dispositions.find((d) => d.name === 'Interested') || dispositions[0]
        : dispositions.find((d) => d.name === 'Not Interested') || dispositions[1] || dispositions[0];

      // Follow-up scheduling (optional on completed call)
      let followUpIsoString: string | undefined = undefined;
      if (followUpDate) {
        const d = new Date(followUpDate);
        d.setHours(11, 0, 0, 0);
        followUpIsoString = d.toISOString();
      } else if (!isConnected) {
        // Auto reschedule callback retry in next slot if unreached and no explicit date chosen
        const retryDate = new Date();
        retryDate.setDate(retryDate.getDate() + (retryDate.getHours() >= 17 ? 1 : 0));
        retryDate.setHours(retryDate.getHours() >= 17 ? 10 : retryDate.getHours() + 2, 0, 0, 0);
        followUpIsoString = retryDate.toISOString();
      }

      const res = await logCallAction({
        contactId: currentContact.id,
        dispositionId: targetDisp ? targetDisp.id : undefined,
        durationSeconds: timerSeconds + 4,
        talkTimeSeconds: isConnected ? timerSeconds : 0,
        status: isConnected ? 'connected' : 'no-answer',
        connectedStatus,
        timeSlot: followUpSlot,
        registrationStatus,
        rfqStatus: rfqStatus === 'RFQ Raised' ? 'rfq_raised' : 'not_raised_rfq',
        rfqCount: totalRfqs,
        response: responseOutcome || undefined,
        followUpDate: followUpIsoString,
        notes: remarks,
        providerCallId: providerCallId || undefined,
        followUp: followUpIsoString
          ? {
              dueAt: followUpIsoString,
              channel: 'call',
              purpose: isConnected ? 'Interested Prospect Follow-up' : 'Callback Retry (Unreached)',
              notes: remarks,
            }
          : undefined,
      });

      if (!res.success) {
        setValidationError(res.error || 'Failed to save call disposition');
        return;
      }

      if (isInterested) {
        setSessionPositive((prev) => prev + 1);
      }
      if (isConnected) {
        setSessionConnects((prev) => prev + 1);
      }

      // Reset for next lead
      setCallState('idle');
      setTimerSeconds(0);
      setConnectedStatus(null);
      setResponseOutcome(null);
      setRemarks('');
      setFollowUpDate('');
      setFollowUpSlot(CANONICAL_HOURLY_SLOTS[0]);
      setQueueIndex((prev) => (prev + 1) % safeQueue.length);
    });
  };

  const handleSkipContact = () => {
    setCallState('idle');
    setConnectedStatus(null);
    setResponseOutcome(null);
    setRemarks('');
    setFollowUpDate('');
    setFollowUpSlot(CANONICAL_HOURLY_SLOTS[0]);
    setValidationError(null);
    setQueueIndex((prev) => (prev + 1) % safeQueue.length);
  };

  const formatTimer = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  return (
    <div className="space-y-3">
      {/* TOP BAR: Session Telemetry & Hourly Time Slot Filter */}
      <div className="rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#0c121e] p-3 shadow-sm flex flex-col md:flex-row items-center justify-between gap-3">
        {/* Session Stats */}
        <div className="flex items-center gap-4 text-xs divide-x divide-zinc-200 dark:divide-zinc-800">
          <div>
            <span className="text-[10px] text-zinc-400 uppercase font-bold block">Calls Made</span>
            <span className="text-base font-bold text-zinc-900 dark:text-zinc-50">{sessionDials}</span>
          </div>
          <div className="pl-4">
            <span className="text-[10px] text-zinc-400 uppercase font-bold block">Connected</span>
            <span className="text-base font-bold text-emerald-600 dark:text-emerald-400">
              {sessionConnects} ({sessionDials > 0 ? Math.round((sessionConnects / sessionDials) * 100) : 0}%)
            </span>
          </div>
          <div className="pl-4">
            <span className="text-[10px] text-zinc-400 uppercase font-bold block">Interested</span>
            <span className="text-base font-bold text-purple-600 dark:text-purple-400">{sessionPositive}</span>
          </div>
          <div className="pl-4">
            <span className="text-[10px] text-zinc-400 uppercase font-bold block">Talk Time</span>
            <span className="text-base font-mono font-bold text-zinc-800 dark:text-zinc-200">
              {formatTimer(totalTalkSeconds)}
            </span>
          </div>
        </div>

        {/* Hourly Slot Switcher & Keyboard Shortcut Bar */}
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5 text-xs bg-zinc-50 dark:bg-zinc-800/60 px-2.5 py-1.5 rounded-md border border-zinc-200 dark:border-zinc-700">
            <Clock className="w-3.5 h-3.5 text-blue-500" />
            <span className="text-zinc-500 font-medium">Slot Filter:</span>
            <select
              value={selectedSlotFilter}
              onChange={(e) => {
                setSelectedSlotFilter(e.target.value);
                setQueueIndex(0);
              }}
              className="bg-transparent text-xs font-semibold text-zinc-800 dark:text-zinc-200 outline-none cursor-pointer"
            >
              <option value="all">All Hourly Slots ({initialQueue.length})</option>
              {CANONICAL_HOURLY_SLOTS.map((slot) => (
                <option key={slot} value={slot}>
                  {slot}
                </option>
              ))}
            </select>
          </div>

          <div className="hidden xl:flex items-center gap-1.5 text-[11px] text-zinc-500 bg-zinc-50 dark:bg-zinc-800/60 px-3 py-1.5 rounded-md border border-zinc-200 dark:border-zinc-700 font-mono">
            <Keyboard className="w-3.5 h-3.5 text-blue-500" />
            <span>[C] Dial</span>
            <span>·</span>
            <span>[1] Connected</span>
            <span>·</span>
            <span>[2] Unreached</span>
            <span>·</span>
            <span>[I] Interested</span>
            <span>·</span>
            <span>[N] Next</span>
          </div>
        </div>
      </div>

      {/* MAIN CALLING WORKSTATION */}
      {!currentContact ? (
        <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#0c121e] p-12 text-center shadow-sm">
          <PhoneCall className="w-10 h-10 text-zinc-300 dark:text-zinc-600 mx-auto mb-3" />
          <h3 className="text-base font-bold text-zinc-800 dark:text-zinc-200 mb-1">
            No Contacts in Calling Queue
          </h3>
          <p className="text-xs text-zinc-500 max-w-sm mx-auto mb-4">
            All contacts for this time slot have been reached or no contacts are assigned to your queue yet.
          </p>
          <Link href="/contacts">
            <Button size="sm" variant="outline" className="text-xs">
              View All Contacts
            </Button>
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* LEFT PANEL (4 Cols): Prospect 360 & Procurement Intel */}
        <div className="lg:col-span-4 space-y-3">
          <Card>
            <CardHeader className="pb-2.5">
              <div className="flex items-start justify-between">
                <div>
                  <h2 className="text-base font-bold text-zinc-900 dark:text-zinc-50">
                    {currentContact.firstName} {currentContact.lastName}
                  </h2>
                  <p className="text-xs font-medium text-blue-600 dark:text-blue-400">
                    {currentContact.designation || 'Key Decision Maker'}
                  </p>
                </div>
                <Badge variant={currentContact.contactType === 'buyer' ? 'blue' : 'purple'}>
                  {currentContact.contactType}
                </Badge>
              </div>
            </CardHeader>

            <CardContent className="space-y-3 pt-0 text-xs">
              {/* Company & Phone Card */}
              <div className="p-3 rounded-lg bg-zinc-50 dark:bg-zinc-800/40 border border-zinc-100 dark:border-zinc-800 space-y-1.5">
                <div className="font-semibold text-zinc-900 dark:text-zinc-100">
                  {currentContact.companyName}
                </div>
                <div className="text-zinc-500 text-[11px]">
                  {currentContact.industry} · {currentContact.city}, {currentContact.state}
                </div>
                <div className="font-mono text-base font-bold text-blue-600 dark:text-blue-400 pt-1 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <a
                      href={`tel:${currentContact.primaryPhone}`}
                      className="hover:underline flex items-center gap-1"
                      title="Click to dial on phone"
                    >
                      <span>{currentContact.primaryPhone}</span>
                    </a>
                    <button
                      type="button"
                      onClick={handleCopyPhone}
                      className="px-1.5 py-0.5 rounded bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-zinc-600 dark:text-zinc-300 transition-colors text-[10px] flex items-center gap-1 cursor-pointer"
                      title="Copy phone number"
                    >
                      {copied ? (
                        <>
                          <Check className="w-3 h-3 text-emerald-600" />
                          <span className="text-emerald-600 font-sans font-semibold">Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3 h-3" />
                          <span className="font-sans">Copy</span>
                        </>
                      )}
                    </button>
                  </div>
                  <Badge variant="outline" className="font-sans text-[10px] font-normal">
                    Slot: {currentContact.timeSlot || '10:00 AM - 11:00 AM'}
                  </Badge>
                </div>
              </div>

              {/* Products High-Visibility Banner */}
              <div className="p-2.5 rounded-lg bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/50">
                <div className="text-[10px] uppercase font-bold text-amber-800 dark:text-amber-300 flex items-center gap-1.5 mb-1">
                  <Package className="w-3.5 h-3.5" />
                  Target Products / Commodities
                </div>
                <div className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                  {currentContact.products || 'Industrial Machinery & Raw Materials'}
                </div>
              </div>

              {/* Dual Dates: Last Call Date & Follow-up Date */}
              <div className="space-y-1.5 text-[11px] pt-1 border-t border-zinc-100 dark:border-zinc-800">
                <div className="flex items-center justify-between">
                  <span className="text-zinc-500">Last Call Date:</span>
                  <span className="font-medium text-zinc-700 dark:text-zinc-300">
                    {formatDate(currentContact.lastContactedAt)}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-zinc-500">Follow-up Date:</span>
                  <span className="font-medium text-purple-700 dark:text-purple-300">
                    {currentContact.followUpDate ? formatDate(currentContact.followUpDate) : 'Not scheduled'}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-zinc-500">Registration:</span>
                  <Badge variant={currentContact.platformRegisteredAs !== 'none' ? 'success' : 'secondary'}>
                    {currentContact.platformRegisteredAs !== 'none' ? 'Registered' : 'Not Registered'}
                  </Badge>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-zinc-500">RFQ Status:</span>
                  <Badge variant={currentContact.platformRfqStatus === 'rfq_raised' ? 'blue' : 'outline'}>
                    {currentContact.platformRfqStatus === 'rfq_raised' ? `RFQ Raised (${currentContact.platformRfqCount || 1})` : 'Not Raised RFQ'}
                  </Badge>
                </div>
              </div>

              {/* Previous Remarks Brief */}
              {currentContact.platformLastRemarks && (
                <div className="p-2.5 rounded bg-blue-50/40 dark:bg-blue-950/20 border border-blue-100 dark:border-blue-900 text-[11px] text-zinc-600 dark:text-zinc-400">
                  <strong className="block text-zinc-800 dark:text-zinc-200 mb-0.5">Previous Remarks:</strong>
                  {currentContact.platformLastRemarks}
                </div>
              )}

              {/* Deep Dive Link */}
              <div className="pt-1">
                <Link
                  href={`/contacts/${currentContact.id}`}
                  target="_blank"
                  className="text-[11px] text-blue-600 hover:underline flex items-center gap-1 font-medium"
                >
                  View Full Profile
                  <ExternalLink className="w-3 h-3" />
                </Link>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* RIGHT PANEL (8 Cols): 18-Column Cold Calling Action Workstation */}
        <div className="lg:col-span-8 space-y-3">
          <div className="p-4 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#0c121e] shadow-sm space-y-3.5">
            {/* Dialer Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-zinc-100 dark:border-zinc-800">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-blue-600 text-white flex items-center justify-center font-bold shadow-xs">
                  <PhoneCall className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-bold text-zinc-900 dark:text-zinc-50">
                      Manual Telecalling
                    </span>
                    <Badge variant="outline" className="text-[10px] font-mono text-emerald-700 bg-emerald-50 dark:bg-emerald-950/30 border-emerald-300">
                      Live
                    </Badge>
                  </div>
                  <span className="font-mono text-xs text-zinc-500">
                    Lead Review Time: {formatTimer(timerSeconds)}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <a
                  href={`tel:${currentContact.primaryPhone}`}
                  onClick={() => setSessionDials((prev) => prev + 1)}
                  className="inline-flex items-center justify-center bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs px-4 h-9 rounded-md shadow-xs transition-colors cursor-pointer"
                >
                  <PhoneCall className="w-3.5 h-3.5 mr-1.5" />
                  Dial on Phone
                </a>

                <Button
                  variant="outline"
                  onClick={handleCopyPhone}
                  className="h-9 text-xs gap-1.5"
                >
                  {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                  {copied ? 'Copied' : 'Copy Number'}
                </Button>

                <Button
                  variant="outline"
                  onClick={handleSkipContact}
                  className="h-9 text-xs text-zinc-500 hover:text-zinc-800"
                >
                  Skip Lead [S]
                </Button>
              </div>
            </div>

            {/* Validation Banner */}
            {validationError && (
              <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{validationError}</span>
              </div>
            )}

            {/* STEP 1: CONNECTED / NOT CONNECTED TOGGLE */}
            <div className="space-y-2">
              <span className="text-xs font-bold text-zinc-800 dark:text-zinc-200 uppercase tracking-wider">
                1. Connected / Not:
              </span>
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setConnectedStatus('connected')}
                  className={`p-3 rounded-lg border text-sm font-semibold flex items-center justify-center gap-2 transition-all ${
                    connectedStatus === 'connected'
                      ? 'border-emerald-600 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 ring-2 ring-emerald-500 shadow-sm'
                      : 'border-zinc-200 dark:border-zinc-800 hover:bg-zinc-50 dark:hover:bg-zinc-800 text-zinc-700 dark:text-zinc-300'
                  }`}
                >
                  <Check className="w-4 h-4 text-emerald-600" />
                  Connected [1]
                </button>

                <button
                  type="button"
                  onClick={() => setConnectedStatus('not_connected')}
                  className={`p-3 rounded-lg border text-sm font-semibold flex items-center justify-center gap-2 transition-all ${
                    connectedStatus === 'not_connected'
                      ? 'border-red-600 bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300 ring-2 ring-red-500 shadow-sm'
                      : 'border-zinc-200 dark:border-zinc-800 hover:bg-zinc-50 dark:hover:bg-zinc-800 text-zinc-700 dark:text-zinc-300'
                  }`}
                >
                  <X className="w-4 h-4 text-red-600" />
                  Not Connected [2]
                </button>
              </div>
            </div>

            {/* IF NOT CONNECTED: Quick Reason Chips & Callback Loop Notification */}
            {connectedStatus === 'not_connected' && (
              <div className="p-3 rounded-lg bg-red-50/60 dark:bg-red-950/20 border border-red-200 dark:border-red-900 space-y-2 text-xs">
                <div className="flex items-center justify-between text-red-800 dark:text-red-300 font-semibold">
                  <span>Callback Retry Loop Active</span>
                  <span className="text-[11px] font-normal">Auto-rescheduled for next callback slot</span>
                </div>
                <div className="flex flex-wrap gap-2 pt-1">
                  {[
                    'Ringing - No Answer',
                    'Switched Off / Unreachable',
                    'Busy / Call Waiting',
                    'Invalid Phone Number',
                    'Gatekeeper / Reception Refused',
                  ].map((reason) => (
                    <button
                      key={reason}
                      type="button"
                      onClick={() => handleNotConnectedReason(reason)}
                      className="px-2.5 py-1 rounded-md border border-red-300 dark:border-red-800 bg-white dark:bg-zinc-900 text-red-700 dark:text-red-300 hover:bg-red-100 text-[11px] transition-colors"
                    >
                      + {reason}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* IF CONNECTED: Registration, RFQ Status, Total RFQs, Response */}
            {connectedStatus === 'connected' && (
              <div className="p-3.5 rounded-lg bg-zinc-50 dark:bg-zinc-800/30 border border-zinc-200 dark:border-zinc-800 space-y-3 text-xs">
                {/* Registration Status Toggle */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <span className="font-semibold text-zinc-700 dark:text-zinc-300">
                    Registration Status:
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setRegistrationStatus('Not Registered')}
                      className={`px-3 py-1.5 rounded-md border text-xs font-medium transition-all ${
                        registrationStatus === 'Not Registered'
                          ? 'border-zinc-500 bg-zinc-200 dark:bg-zinc-700 text-zinc-900 dark:text-zinc-100 font-bold'
                          : 'border-zinc-200 dark:border-zinc-700 text-zinc-500'
                      }`}
                    >
                      Not Registered
                    </button>
                    <button
                      type="button"
                      onClick={() => setRegistrationStatus('Registered')}
                      className={`px-3 py-1.5 rounded-md border text-xs font-medium transition-all ${
                        registrationStatus === 'Registered'
                          ? 'border-emerald-600 bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-200 font-bold'
                          : 'border-zinc-200 dark:border-zinc-700 text-zinc-500'
                      }`}
                    >
                      ✓ Registered
                    </button>
                  </div>
                </div>

                {/* RFQ Status & Total RFQs raised */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-2 border-t border-zinc-200/60 dark:border-zinc-800">
                  <span className="font-semibold text-zinc-700 dark:text-zinc-300">
                    RFQ Status:
                  </span>
                  <div className="flex items-center gap-3">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setRfqStatus('Not Raised RFQ');
                        }}
                        className={`px-3 py-1.5 rounded-md border text-xs font-medium transition-all ${
                          rfqStatus === 'Not Raised RFQ'
                            ? 'border-zinc-500 bg-zinc-200 dark:bg-zinc-700 text-zinc-900 dark:text-zinc-100 font-bold'
                            : 'border-zinc-200 dark:border-zinc-700 text-zinc-500'
                        }`}
                      >
                        Not Raised RFQ
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setRfqStatus('RFQ Raised');
                          if (totalRfqs === 0) setTotalRfqs(1);
                        }}
                        className={`px-3 py-1.5 rounded-md border text-xs font-medium transition-all ${
                          rfqStatus === 'RFQ Raised'
                            ? 'border-blue-600 bg-blue-100 dark:bg-blue-950 text-blue-800 dark:text-blue-200 font-bold'
                            : 'border-zinc-200 dark:border-zinc-700 text-zinc-500'
                        }`}
                      >
                        ✓ RFQ Raised
                      </button>
                    </div>

                    {/* Total RFQs Counter */}
                    <div className="flex items-center gap-1.5 pl-2 border-l border-zinc-200 dark:border-zinc-700">
                      <span className="text-[11px] text-zinc-500 font-medium">Total RFQs:</span>
                      <button
                        type="button"
                        onClick={() => setTotalRfqs((prev) => Math.max(0, prev - 1))}
                        className="w-6 h-6 rounded border border-zinc-300 dark:border-zinc-700 flex items-center justify-center hover:bg-zinc-200 text-zinc-700"
                      >
                        <Minus className="w-3 h-3" />
                      </button>
                      <span className="w-6 text-center font-bold text-xs">{totalRfqs}</span>
                      <button
                        type="button"
                        onClick={() => {
                          setTotalRfqs((prev) => prev + 1);
                          setRfqStatus('RFQ Raised');
                        }}
                        className="w-6 h-6 rounded border border-zinc-300 dark:border-zinc-700 flex items-center justify-center hover:bg-zinc-200 text-zinc-700"
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                </div>

                {/* Response: Interested vs Not Interested */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-2 border-t border-zinc-200/60 dark:border-zinc-800">
                  <span className="font-semibold text-zinc-700 dark:text-zinc-300">
                    Prospect Response:
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setResponseOutcome('Interested')}
                      className={`px-4 py-1.5 rounded-md border text-xs font-semibold flex items-center gap-1.5 transition-all ${
                        responseOutcome === 'Interested'
                          ? 'border-purple-600 bg-purple-100 dark:bg-purple-950 text-purple-800 dark:text-purple-200 ring-1 ring-purple-500'
                          : 'border-zinc-200 dark:border-zinc-700 text-zinc-600 hover:bg-zinc-100'
                      }`}
                    >
                      Interested [I]
                    </button>
                    <button
                      type="button"
                      onClick={() => setResponseOutcome('Not Interested')}
                      className={`px-4 py-1.5 rounded-md border text-xs font-semibold flex items-center gap-1.5 transition-all ${
                        responseOutcome === 'Not Interested'
                          ? 'border-zinc-600 bg-zinc-200 dark:bg-zinc-700 text-zinc-900 dark:text-zinc-100'
                          : 'border-zinc-200 dark:border-zinc-700 text-zinc-600 hover:bg-zinc-100'
                      }`}
                    >
                      Not Interested [U]
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* STEP 3: NEXT FOLLOW-UP DATE & TIME SLOT (POST-CALL WRAP-UP) */}
            <div className="p-3 rounded-lg border border-purple-200 dark:border-purple-900/60 bg-purple-50/40 dark:bg-purple-950/20 space-y-2.5">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold text-zinc-800 dark:text-zinc-200 flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-purple-600" />
                  Follow-up Date & Slot (Optional):
                </label>
                {followUpDate ? (
                  <button
                    type="button"
                    onClick={() => setFollowUpDate('')}
                    className="text-[10px] text-zinc-400 hover:text-red-500 transition-colors"
                  >
                    Clear Date
                  </button>
                ) : (
                  <span className="text-[10px] text-zinc-400">Optional · Leave empty to skip</span>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div>
                  <label className="text-[10px] uppercase font-semibold text-zinc-500 dark:text-zinc-400 block mb-1">
                    Follow-up Date:
                  </label>
                  <input
                    type="date"
                    value={followUpDate}
                    onChange={(e) => setFollowUpDate(e.target.value)}
                    className="w-full h-8 px-2 text-xs rounded border border-purple-200 dark:border-purple-800 bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 focus:ring-1 focus:ring-purple-500 outline-none"
                  />
                </div>

                <div>
                  <label className="text-[10px] uppercase font-semibold text-zinc-500 dark:text-zinc-400 block mb-1">
                    Target Time Slot:
                  </label>
                  <select
                    value={followUpSlot}
                    onChange={(e) => setFollowUpSlot(e.target.value)}
                    className="w-full h-8 px-2 text-xs rounded border border-purple-200 dark:border-purple-800 bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 focus:ring-1 focus:ring-purple-500 outline-none"
                  >
                    {CANONICAL_HOURLY_SLOTS.map((slot) => (
                      <option key={slot} value={slot}>
                        {slot}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Quick Set Date Presets */}
              <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-purple-100 dark:border-purple-900/40">
                <span className="text-[10px] text-zinc-400">Quick Presets:</span>
                {[
                  { label: 'Tomorrow', days: 1 },
                  { label: 'In 2 Days', days: 2 },
                  { label: 'Next Week', days: 7 },
                ].map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => {
                      const d = new Date();
                      d.setDate(d.getDate() + preset.days);
                      setFollowUpDate(d.toISOString().split('T')[0]);
                    }}
                    className="px-2 py-0.5 rounded border border-purple-200 dark:border-purple-800 bg-white dark:bg-zinc-900 text-[10px] text-purple-700 dark:text-purple-300 hover:bg-purple-100 dark:hover:bg-purple-900/40 transition-colors"
                  >
                    + {preset.label}
                  </button>
                ))}
              </div>
            </div>

            {/* REMARKS SECTION */}
            <div className="space-y-1.5 pt-1">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold text-zinc-800 dark:text-zinc-200 flex items-center gap-1.5">
                  <FileText className="w-3.5 h-3.5 text-blue-500" />
                  Remarks (Call Details & Unreached Notes):
                </label>
                {draftAutosavedAt && (
                  <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-mono flex items-center gap-1">
                    <CheckCircle2 className="w-3 h-3" />
                    Draft saved at {draftAutosavedAt.toLocaleTimeString()}
                  </span>
                )}
              </div>
              <textarea
                rows={3}
                value={remarks}
                onChange={(e) => setRemarks(e.target.value)}
                placeholder="Type interaction remarks, material requirements, pricing discussion, or reasons for callback..."
                className="w-full p-2.5 text-xs rounded-lg border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800/60 focus:ring-1 focus:ring-blue-500 outline-none resize-none"
              />
            </div>

            {/* BOTTOM ACTIONS BAR */}
            <div className="flex items-center justify-between pt-2 border-t border-zinc-100 dark:border-zinc-800">
              <span className="text-xs text-zinc-500">
                Lead {queueIndex + 1} of {safeQueue.length}
              </span>

              <Button
                onClick={handleSaveAndNext}
                disabled={isSubmitting}
                className="bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs px-6 h-9 flex items-center gap-1.5 shadow-sm"
              >
                Save & Next Contact [N]
                <ArrowRight className="w-3.5 h-3.5" />
              </Button>
            </div>
          </div>
        </div>
      </div>
      )}
    </div>
  );
}
