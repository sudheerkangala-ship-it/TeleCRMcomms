'use client';

import { useState, useEffect, useTransition } from 'react';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Send,
  MessageSquare,
  Smartphone,
  AlertTriangle,
  CheckCircle2,
  Sparkles,
  ShieldAlert,
  User,
  Building2,
  Mail,
  Info,
  Clock,
  RotateCcw,
} from 'lucide-react';
import {
  MessageChannel,
  DltTemplateRule,
  SegmentCalcResult,
} from '@/lib/messaging/types';
import {
  calculateSmsSegments,
  extractTemplateVariables,
  interpolateTemplate,
} from '@/lib/messaging/calculator';
import { sendSingleMessageAction } from '@/app/actions/messaging-actions';

interface ContactRecipient {
  id: string;
  name: string;
  phone: string;
  email?: string | null;
  companyName?: string | null;
  isDnd: boolean;
}

interface ComposerClientProps {
  templates: DltTemplateRule[];
  contacts: ContactRecipient[];
  initialTemplateId?: string;
}

export function ComposerClient({
  templates,
  contacts,
  initialTemplateId,
}: ComposerClientProps) {
  const [selectedChannel, setSelectedChannel] = useState<MessageChannel>('sms');
  const [selectedContactId, setSelectedContactId] = useState<string>(contacts[0]?.id || '');
  const [customToAddress, setCustomToAddress] = useState<string>(contacts[0]?.phone || '');
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>(initialTemplateId || '');
  const [messageBody, setMessageBody] = useState<string>('');
  const [emailSubject, setEmailSubject] = useState<string>('');
  const [variableValues, setVariableValues] = useState<Record<string, string>>({});

  // Calculation & Validation State
  const [segmentStats, setSegmentStats] = useState<SegmentCalcResult>({
    encoding: 'GSM-7',
    charCount: 0,
    segmentCount: 0,
    charsRemainingInSegment: 160,
    maxCharsPerSegment: 160,
  });

  const [sendResult, setSendResult] = useState<{
    success?: boolean;
    error?: string;
    isSuppressed?: boolean;
    messageId?: string;
  } | null>(null);

  const [isPending, startTransition] = useTransition();

  const activeContact = contacts.find((c) => c.id === selectedContactId);

  // Sync recipient address on contact change
  useEffect(() => {
    if (activeContact) {
      if (selectedChannel === 'email') {
        setCustomToAddress(activeContact.email || 'procurement@enterprise.in');
      } else {
        setCustomToAddress(activeContact.phone);
      }
    }
  }, [selectedContactId, selectedChannel, activeContact]);

  // Load template defaults
  useEffect(() => {
    if (selectedTemplateId) {
      const tmpl = templates.find((t) => t.id === selectedTemplateId);
      if (tmpl) {
        setSelectedChannel(tmpl.channel);
        setMessageBody(tmpl.body);
        if (tmpl.subject) setEmailSubject(tmpl.subject);

        // Pre-fill smart defaults for contact
        const defaults: Record<string, string> = {};
        if (activeContact) {
          defaults['contact_name'] = activeContact.name;
          defaults['name'] = activeContact.name;
          defaults['1'] = activeContact.name;
          defaults['company_name'] = activeContact.companyName || 'Enterprise';
          defaults['product'] = 'Prime Steel TMT Bars';
          defaults['2'] = 'Prime Steel TMT Bars';
          defaults['city'] = 'Mumbai';
        }
        setVariableValues(defaults);
      }
    } else {
      // Default initial message body if none selected
      if (!messageBody && templates.length > 0) {
        const firstSms = templates.find((t) => t.channel === 'sms') || templates[0];
        setSelectedTemplateId(firstSms.id);
      }
    }
  }, [selectedTemplateId, activeContact, templates]);

  // Live recalculate segments
  useEffect(() => {
    const rendered = interpolateTemplate(messageBody, variableValues);
    const stats = calculateSmsSegments(rendered);
    setSegmentStats(stats);
  }, [messageBody, variableValues]);

  // Extracted variables
  const detectedVariables = extractTemplateVariables(messageBody);

  const renderedPreview = interpolateTemplate(messageBody, variableValues);

  const isCurrentContactDnd = activeContact?.isDnd || false;

  const handleSend = () => {
    setSendResult(null);

    startTransition(async () => {
      try {
        const res = await sendSingleMessageAction({
          contactId: selectedContactId || 'manual-contact',
          channel: selectedChannel,
          toAddress: customToAddress.trim(),
          templateId: selectedTemplateId || undefined,
          subject: selectedChannel === 'email' ? emailSubject : undefined,
          body: messageBody,
          variables: variableValues,
        });

        setSendResult(res);
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : 'Dispatch failed';
        setSendResult({ success: false, error: msg });
      }
    });
  };

  return (
    <div className="w-full space-y-3">
      {/* Status Bar */}
      <div className="flex items-center justify-end">
        <Badge variant="outline" className="text-[10px] uppercase font-mono tracking-wider bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400 border-emerald-300 dark:border-emerald-800">
          DLT Pre-Flight Active
        </Badge>
      </div>

      {/* DND Alert Banner if Contact is Suppressed */}
      {isCurrentContactDnd && (
        <div className="p-3.5 rounded-lg border border-red-300 dark:border-red-900 bg-red-50 dark:bg-red-950/30 flex items-center justify-between text-xs text-red-900 dark:text-red-200">
          <div className="flex items-center gap-2.5">
            <ShieldAlert className="h-5 w-5 text-red-600 dark:text-red-400 shrink-0" />
            <div>
              <span className="font-bold block">RECIPIENT ON DND SUPPRESSION LIST</span>
              <span className="text-[11px] text-red-700 dark:text-red-300">
                This destination is registered on the National Consumer Preference Register (DND). Outbound messages will be blocked.
              </span>
            </div>
          </div>
          <Badge variant="outline" className="bg-red-100 text-red-800 border-red-300 font-mono text-[10px]">
            SEND BLOCKED
          </Badge>
        </div>
      )}

      {/* Result feedback message */}
      {sendResult && (
        <div
          className={`p-3.5 rounded-lg border text-xs flex items-center justify-between animate-in fade-in duration-200 ${
            sendResult.success
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900 dark:bg-emerald-950/30 dark:border-emerald-800 dark:text-emerald-200'
              : 'bg-red-50 border-red-200 text-red-900 dark:bg-red-950/30 dark:border-red-800 dark:text-red-200'
          }`}
        >
          <div className="flex items-center gap-2.5">
            {sendResult.success ? (
              <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
            ) : (
              <AlertTriangle className="h-4 w-4 text-red-600 dark:text-red-400" />
            )}
            <span>
              {sendResult.success
                ? `Message successfully queued and dispatched! Message ID: ${sendResult.messageId}`
                : sendResult.error}
            </span>
          </div>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setSendResult(null)}
            className="h-6 text-[10px]"
          >
            Dismiss
          </Button>
        </div>
      )}

      {/* Main Composer Two-Column Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: Form Controls (7 cols) */}
        <div className="lg:col-span-7 space-y-4">
          <Card className="border-zinc-200 dark:border-zinc-800 shadow-sm">
            <CardHeader className="pb-3 border-b border-zinc-200 dark:border-zinc-800">
              <div className="flex items-center justify-between">
                <CardTitle className="text-sm font-semibold">Message Parameters</CardTitle>
                {/* Channel Selector */}
                <div className="flex items-center gap-1">
                  {(['sms', 'whatsapp', 'email'] as MessageChannel[]).map((ch) => (
                    <Button
                      key={ch}
                      type="button"
                      variant={selectedChannel === ch ? 'default' : 'outline'}
                      size="sm"
                      onClick={() => {
                        setSelectedChannel(ch);
                        // Reset template to matching channel
                        const matching = templates.find((t) => t.channel === ch);
                        if (matching) setSelectedTemplateId(matching.id);
                      }}
                      className="h-7 text-xs capitalize"
                    >
                      {ch === 'sms' ? 'DLT SMS' : ch}
                    </Button>
                  ))}
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-4 pt-4 text-xs">
              {selectedChannel === 'email' && (
                <div className="flex items-center justify-between p-2.5 rounded-md bg-purple-50 dark:bg-purple-950/40 border border-purple-200 dark:border-purple-800 text-[11px] text-purple-900 dark:text-purple-200">
                  <div className="flex items-center gap-2">
                    <Sparkles className="w-3.5 h-3.5 text-purple-600" />
                    <span>Outbound Gateway: <strong>Apollo.io Emailer Mailbox</strong></span>
                  </div>
                  <Badge variant="outline" className="text-[10px] font-mono bg-purple-100 dark:bg-purple-900 text-purple-800 dark:text-purple-300">
                    outreach@procucev.com
                  </Badge>
                </div>
              )}

              {/* Recipient Selection */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold text-zinc-700 dark:text-zinc-300 block mb-1">
                    Select Contact
                  </label>
                  <select
                    value={selectedContactId}
                    onChange={(e) => setSelectedContactId(e.target.value)}
                    className="w-full p-2 text-xs bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-md font-mono"
                  >
                    {contacts.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} ({c.companyName || 'Ind.'}) {c.isDnd ? '[DND]' : ''}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="font-semibold text-zinc-700 dark:text-zinc-300 block mb-1">
                    Destination ({selectedChannel === 'email' ? 'Email' : 'Phone'}) *
                  </label>
                  <input
                    type="text"
                    value={customToAddress}
                    onChange={(e) => setCustomToAddress(e.target.value)}
                    className="w-full p-2 text-xs bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-md font-mono font-medium"
                  />
                </div>
              </div>

              {/* Template Selector */}
              <div>
                <label className="font-semibold text-zinc-700 dark:text-zinc-300 block mb-1">
                  Choose Approved Template
                </label>
                <select
                  value={selectedTemplateId}
                  onChange={(e) => setSelectedTemplateId(e.target.value)}
                  className="w-full p-2 text-xs bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-md"
                >
                  <option value="">-- Custom Text (Non-DLT / Ad-hoc) --</option>
                  {templates
                    .filter((t) => t.channel === selectedChannel)
                    .map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name} {t.dltHeader ? `[Header: ${t.dltHeader}]` : ''}
                      </option>
                    ))}
                </select>
              </div>

              {/* Email Subject if Email */}
              {selectedChannel === 'email' && (
                <div>
                  <label className="font-semibold text-zinc-700 dark:text-zinc-300 block mb-1">
                    Email Subject Line *
                  </label>
                  <input
                    type="text"
                    value={emailSubject}
                    onChange={(e) => setEmailSubject(e.target.value)}
                    placeholder="Subject..."
                    className="w-full p-2 text-xs bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-md"
                  />
                </div>
              )}

              {/* Message Body Input */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="font-semibold text-zinc-700 dark:text-zinc-300">
                    Template Content
                  </label>
                  {selectedChannel === 'sms' && (
                    <span className="text-[10px] text-zinc-500 font-mono">
                      Header: <strong className="text-zinc-800 dark:text-zinc-200">PRCUEV</strong>
                    </span>
                  )}
                </div>
                <textarea
                  rows={4}
                  value={messageBody}
                  onChange={(e) => setMessageBody(e.target.value)}
                  placeholder="Type message text or select an approved template..."
                  className="w-full p-2.5 text-xs bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-md font-sans leading-relaxed"
                />
              </div>

              {/* Live Character & Segment Counter Bar (SMS) */}
              {selectedChannel === 'sms' && (
                <div className="p-3 bg-zinc-50/75 dark:bg-zinc-900/40 rounded-md border border-zinc-200 dark:border-zinc-800 space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-semibold text-zinc-700 dark:text-zinc-300">
                        {segmentStats.charCount} Characters
                      </span>
                      <span className="text-zinc-400">·</span>
                      <Badge
                        variant="outline"
                        className={`text-[10px] font-mono ${
                          segmentStats.encoding === 'GSM-7'
                            ? 'bg-blue-50 text-blue-700 border-blue-300 dark:bg-blue-950/40 dark:text-blue-400'
                            : 'bg-purple-50 text-purple-700 border-purple-300 dark:bg-purple-950/40 dark:text-purple-400'
                        }`}
                      >
                        {segmentStats.encoding}
                      </Badge>
                    </div>

                    <div className="flex items-center gap-2 font-mono text-[11px]">
                      <span className="text-zinc-500">Billable Segments:</span>
                      <Badge className="font-mono text-xs px-2 py-0.5">
                        {segmentStats.segmentCount || 1} {segmentStats.segmentCount === 1 ? 'Part' : 'Parts'}
                      </Badge>
                    </div>
                  </div>

                  <div className="text-[11px] text-zinc-500 flex justify-between items-center font-mono">
                    <span>
                      {segmentStats.charsRemainingInSegment} characters left in current segment
                    </span>
                    <span>
                      Est. Carrier Cost: ₹{(segmentStats.segmentCount * 0.14).toFixed(2)}
                    </span>
                  </div>
                </div>
              )}

              {/* Dynamic Variable Input Fields */}
              {detectedVariables.length > 0 && (
                <div className="space-y-2 pt-2 border-t border-zinc-100 dark:border-zinc-800">
                  <div className="flex items-center gap-1.5 text-zinc-700 dark:text-zinc-300 font-semibold">
                    <Sparkles className="h-3.5 w-3.5 text-primary" />
                    <span>Interpolated Template Variables</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {detectedVariables.map((v) => (
                      <div key={v} className="bg-zinc-50 dark:bg-zinc-900/50 p-2 rounded border border-zinc-200 dark:border-zinc-800">
                        <label className="text-[10px] font-mono text-zinc-500 block mb-0.5">
                          {`{#${v}#}`}
                        </label>
                        <input
                          type="text"
                          value={variableValues[v] || ''}
                          onChange={(e) =>
                            setVariableValues({ ...variableValues, [v]: e.target.value })
                          }
                          placeholder={`Value for ${v}...`}
                          className="w-full p-1.5 text-xs bg-white dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded font-sans"
                        />
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Action Bar */}
              <div className="pt-3 border-t border-zinc-200 dark:border-zinc-800 flex items-center justify-between">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setMessageBody('');
                    setVariableValues({});
                  }}
                  className="h-8 text-xs gap-1"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Reset
                </Button>

                <Button
                  size="sm"
                  onClick={handleSend}
                  disabled={isPending || isCurrentContactDnd || !customToAddress.trim()}
                  className="h-8 text-xs gap-1.5 px-4"
                >
                  <Send className="h-3.5 w-3.5" />
                  {isPending ? 'Dispatching...' : 'Dispatch Outbound'}
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Right Column: Live Mobile Phone Simulation Preview (5 cols) */}
        <div className="lg:col-span-5 space-y-4">
          <Card className="border-zinc-200 dark:border-zinc-800 shadow-sm sticky top-6">
            <CardHeader className="pb-2 border-b border-zinc-200 dark:border-zinc-800">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Smartphone className="h-4 w-4 text-zinc-500" />
                  <CardTitle className="text-sm font-semibold">Recipient Device Preview</CardTitle>
                </div>
                <Badge variant="outline" className="text-[10px] font-mono">
                  {selectedChannel.toUpperCase()}
                </Badge>
              </div>
            </CardHeader>
            <CardContent className="p-4 flex flex-col items-center">
              {/* Phone Mockup Frame */}
              <div className="w-full max-w-sm rounded-[28px] border-4 border-zinc-300 dark:border-zinc-700 bg-zinc-100 dark:bg-zinc-900 overflow-hidden shadow-xl">
                {/* Phone Speaker & Camera Notch */}
                <div className="h-5 bg-zinc-200 dark:bg-zinc-800 flex items-center justify-center">
                  <div className="h-1 w-12 rounded-full bg-zinc-400 dark:bg-zinc-600" />
                </div>

                {/* Device App Header */}
                <div
                  className={`p-3 text-white flex items-center justify-between ${
                    selectedChannel === 'whatsapp'
                      ? 'bg-emerald-700'
                      : selectedChannel === 'sms'
                      ? 'bg-blue-600'
                      : 'bg-purple-700'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <div className="h-7 w-7 rounded-full bg-white/20 flex items-center justify-center font-bold text-xs">
                      P
                    </div>
                    <div>
                      <div className="font-semibold text-xs leading-none">
                        {selectedChannel === 'sms' ? 'PRCUEV' : 'Procucev B2B'}
                      </div>
                      <div className="text-[10px] text-white/80 mt-0.5">
                        {selectedChannel === 'whatsapp' ? 'Verified Business Account' : 'Procurement Gateway'}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Message Bubble Canvas */}
                <div className="p-4 min-h-[260px] bg-zinc-100 dark:bg-zinc-950/80 flex flex-col justify-end space-y-2">
                  <div
                    className={`max-w-[85%] rounded-lg p-3 text-xs leading-relaxed shadow-sm self-start ${
                      selectedChannel === 'whatsapp'
                        ? 'bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-zinc-900 dark:text-zinc-100'
                        : selectedChannel === 'sms'
                        ? 'bg-white dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 text-zinc-900 dark:text-zinc-100'
                        : 'bg-white dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 text-zinc-900 dark:text-zinc-100'
                    }`}
                  >
                    {selectedChannel === 'email' && emailSubject && (
                      <div className="font-bold border-b border-zinc-200 dark:border-zinc-700 pb-1 mb-1.5 text-[11px]">
                        Subject: {emailSubject}
                      </div>
                    )}
                    <div className="whitespace-pre-line font-sans">
                      {renderedPreview || (
                        <span className="italic text-zinc-400">Message content will preview here...</span>
                      )}
                    </div>
                    <div className="text-[9px] text-zinc-400 text-right mt-1 font-mono">
                      Just now {selectedChannel === 'whatsapp' && '✓✓'}
                    </div>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
