'use client';

import { useState, useTransition } from 'react';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  MessageSquare,
  FileCheck2,
  Plus,
  Search,
  CheckCircle2,
  AlertTriangle,
  Send,
  ShieldCheck,
  Copy,
  Check,
  Hash,
  Sparkles,
} from 'lucide-react';
import Link from 'next/link';
import { DltTemplateRule, MessageChannel } from '@/lib/messaging/types';
import { createTemplateAction } from '@/app/actions/messaging-actions';
import { extractTemplateVariables } from '@/lib/messaging/calculator';
import { UserRole } from '@/lib/auth/roles';

interface TemplatesClientProps {
  initialTemplates: DltTemplateRule[];
  currentUserRole: UserRole;
}

export function TemplatesClient({ initialTemplates, currentUserRole }: TemplatesClientProps) {
  const [templatesList, setTemplatesList] = useState<DltTemplateRule[]>(initialTemplates);
  const [activeChannel, setActiveChannel] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Form state
  const [channel, setChannel] = useState<MessageChannel>('sms');
  const [name, setName] = useState('');
  const [category, setCategory] = useState('transactional');
  const [body, setBody] = useState('');
  const [dltTemplateId, setDltTemplateId] = useState('');
  const [dltHeader, setDltHeader] = useState('PRCUEV');
  const [whatsappTemplateName, setWhatsappTemplateName] = useState('');
  const [subject, setSubject] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const canManage = currentUserRole === 'admin' || currentUserRole === 'manager';

  const filtered = templatesList.filter((t) => {
    if (activeChannel !== 'all' && t.channel !== activeChannel) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchName = t.name.toLowerCase().includes(q);
      const matchBody = t.body.toLowerCase().includes(q);
      const matchDlt = t.dltTemplateId?.includes(q);
      return matchName || matchBody || matchDlt;
    }
    return true;
  });

  const handleCopy = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1500);
  };

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!name.trim()) {
      setFormError('Template name is required.');
      return;
    }
    if (!body.trim()) {
      setFormError('Template body is required.');
      return;
    }
    if (channel === 'sms' && (!dltTemplateId.trim() || dltTemplateId.length < 10)) {
      setFormError('Valid 19-digit DLT Template ID is mandatory for India SMS.');
      return;
    }

    startTransition(async () => {
      try {
        const result = await createTemplateAction({
          channel,
          name: name.trim(),
          category,
          body: body.trim(),
          dltTemplateId: channel === 'sms' ? dltTemplateId.trim() : undefined,
          dltHeader: channel === 'sms' ? dltHeader.trim() : undefined,
          whatsappTemplateName: channel === 'whatsapp' ? whatsappTemplateName.trim() : undefined,
          subject: channel === 'email' ? subject.trim() : undefined,
          language: 'en',
        });

        if (result.success) {
          const varKeys = extractTemplateVariables(body);
          const variablesMap: Record<string, { type: string; required: boolean }> = {};
          varKeys.forEach((k) => {
            variablesMap[k] = { type: 'string', required: true };
          });

          const newTmpl: DltTemplateRule = {
            id: result.templateId,
            channel,
            name: name.trim(),
            category,
            body: body.trim(),
            subject: subject || null,
            dltTemplateId: dltTemplateId || null,
            dltHeader: dltHeader || null,
            whatsappTemplateName: whatsappTemplateName || null,
            variables: variablesMap,
            approvalStatus: channel === 'sms' ? 'approved' : 'draft',
            language: 'en',
            active: true,
            createdAt: new Date(),
          };

          setTemplatesList([newTmpl, ...templatesList]);
          setShowCreateModal(false);
          setName('');
          setBody('');
          setDltTemplateId('');
        } else {
          setFormError(result.error || 'Failed to create template');
        }
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : 'Failed to create template';
        setFormError(msg);
      }
    });
  };

  return (
    <div className="w-full space-y-3">
      {/* Header Controls */}
      <div className="flex items-center justify-between gap-2.5">
        <Badge variant="outline" className="text-[10px] uppercase font-mono tracking-wider bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400 border-emerald-300 dark:border-emerald-800">
          TRAI DLT Verified
        </Badge>

        <div className="flex items-center gap-2">
          {canManage && (
            <Button
              size="sm"
              onClick={() => setShowCreateModal(true)}
              className="h-8 text-xs gap-1.5"
            >
              <Plus className="h-3.5 w-3.5" />
              Register New Template
            </Button>
          )}
          <Link href="/messaging/composer">
            <Button variant="outline" size="sm" className="h-8 text-xs gap-1.5">
              <Send className="h-3.5 w-3.5" />
              Open Composer
            </Button>
          </Link>
        </div>
      </div>

      {/* DLT Compliance Status Banner */}
      <div className="p-3.5 rounded-lg border border-blue-200 dark:border-blue-900/50 bg-blue-50/50 dark:bg-blue-950/20 flex flex-col md:flex-row items-start md:items-center justify-between gap-3 text-xs text-blue-900 dark:text-blue-200">
        <div className="flex items-center gap-2.5">
          <ShieldCheck className="h-4 w-4 text-blue-600 dark:text-blue-400 shrink-0" />
          <span>
            <strong>Procucev Enterprise DLT Profile:</strong> Entity ID <code className="font-mono bg-blue-100 dark:bg-blue-900/60 px-1.5 py-0.5 rounded text-blue-950 dark:text-blue-100">1101569837462819283</code> · Header <code className="font-mono bg-blue-100 dark:bg-blue-900/60 px-1.5 py-0.5 rounded font-bold text-blue-950 dark:text-blue-100">PRCUEV</code> (Service & Transactional)
          </span>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant="outline" className="bg-white/80 dark:bg-zinc-900/80 text-[10px] font-mono text-blue-700 dark:text-blue-300">
            Vilpower / Airtel DLT Portal: Live
          </Badge>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-col sm:flex-row gap-3 items-center justify-between bg-zinc-50 dark:bg-zinc-900/50 p-3 rounded-lg border border-zinc-200 dark:border-zinc-800">
        <div className="relative w-full sm:w-80">
          <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-zinc-400" />
          <input
            type="text"
            placeholder="Search templates by name, body, or DLT ID..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-8 pr-3 py-1.5 text-xs bg-white dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-md focus:outline-none focus:ring-1 focus:ring-primary font-mono"
          />
        </div>

        <div className="flex items-center gap-1.5 w-full sm:w-auto">
          {[
            { id: 'all', label: 'All Channels' },
            { id: 'sms', label: 'DLT SMS' },
            { id: 'whatsapp', label: 'WhatsApp' },
            { id: 'email', label: 'Email' },
          ].map((tab) => (
            <Button
              key={tab.id}
              variant={activeChannel === tab.id ? 'default' : 'outline'}
              size="sm"
              onClick={() => setActiveChannel(tab.id)}
              className="h-7 text-xs"
            >
              {tab.label}
            </Button>
          ))}
        </div>
      </div>

      {/* Templates Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {filtered.length === 0 ? (
          <div className="col-span-2 py-12 text-center text-zinc-500 text-xs">
            No communication templates found for this channel.
          </div>
        ) : (
          filtered.map((tmpl) => (
            <Card key={tmpl.id} className="border-zinc-200 dark:border-zinc-800 shadow-sm flex flex-col justify-between">
              <CardHeader className="pb-2">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <CardTitle className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                        {tmpl.name}
                      </CardTitle>
                      <Badge
                        variant="outline"
                        className={`text-[9px] uppercase font-mono ${
                          tmpl.channel === 'sms'
                            ? 'bg-blue-50 text-blue-700 border-blue-300 dark:bg-blue-950/40 dark:text-blue-400'
                            : tmpl.channel === 'whatsapp'
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-300 dark:bg-emerald-950/40 dark:text-emerald-400'
                            : 'bg-purple-50 text-purple-700 border-purple-300 dark:bg-purple-950/40 dark:text-purple-400'
                        }`}
                      >
                        {tmpl.channel}
                      </Badge>
                    </div>
                    <CardDescription className="text-[11px] text-zinc-500 capitalize mt-0.5 font-mono">
                      Category: {tmpl.category.replace('_', ' ')}
                    </CardDescription>
                  </div>

                  <Badge
                    variant="outline"
                    className={`text-[10px] capitalize ${
                      tmpl.approvalStatus === 'approved'
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-300 dark:bg-emerald-950/40 dark:text-emerald-400'
                        : tmpl.approvalStatus === 'pending_approval'
                        ? 'bg-amber-50 text-amber-700 border-amber-300 dark:bg-amber-950/40 dark:text-amber-400'
                        : 'bg-zinc-100 text-zinc-700 border-zinc-300 dark:bg-zinc-800 dark:text-zinc-300'
                    }`}
                  >
                    {tmpl.approvalStatus === 'approved' ? (
                      <span className="flex items-center gap-1">
                        <CheckCircle2 className="h-3 w-3 text-emerald-600" />
                        Approved
                      </span>
                    ) : (
                      tmpl.approvalStatus.replace('_', ' ')
                    )}
                  </Badge>
                </div>
              </CardHeader>

              <CardContent className="space-y-3 pt-0 text-xs">
                {/* DLT Header & ID Metadata */}
                {tmpl.channel === 'sms' && (
                  <div className="flex flex-wrap items-center gap-2 p-2 rounded bg-zinc-50 dark:bg-zinc-900/60 border border-zinc-200 dark:border-zinc-800 font-mono text-[11px]">
                    <div className="flex items-center gap-1">
                      <span className="text-zinc-400">Header:</span>
                      <span className="font-bold text-zinc-800 dark:text-zinc-200">{tmpl.dltHeader || 'PRCUEV'}</span>
                    </div>
                    <span className="text-zinc-300 dark:text-zinc-700">|</span>
                    <div className="flex items-center gap-1">
                      <span className="text-zinc-400">DLT ID:</span>
                      <span className="text-zinc-800 dark:text-zinc-200 truncate max-w-[140px]">
                        {tmpl.dltTemplateId || 'Pending'}
                      </span>
                      {tmpl.dltTemplateId && (
                        <button
                          onClick={() => handleCopy(tmpl.dltTemplateId!, tmpl.id)}
                          className="text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 ml-0.5"
                          title="Copy DLT ID"
                        >
                          {copiedId === tmpl.id ? (
                            <Check className="h-3 w-3 text-emerald-500" />
                          ) : (
                            <Copy className="h-3 w-3" />
                          )}
                        </button>
                      )}
                    </div>
                  </div>
                )}

                {/* Email Subject */}
                {tmpl.channel === 'email' && tmpl.subject && (
                  <div className="p-2 rounded bg-zinc-50 dark:bg-zinc-900/60 border border-zinc-200 dark:border-zinc-800 font-mono text-[11px]">
                    <span className="text-zinc-400 font-semibold">Subject: </span>
                    <span className="text-zinc-800 dark:text-zinc-200">{tmpl.subject}</span>
                  </div>
                )}

                {/* Body Text */}
                <div className="p-3 rounded bg-zinc-50/75 dark:bg-zinc-900/30 border border-zinc-200 dark:border-zinc-800 text-zinc-800 dark:text-zinc-200 whitespace-pre-line leading-relaxed font-sans">
                  {tmpl.body}
                </div>

                {/* Extracted Variables */}
                <div className="flex items-center gap-1.5 flex-wrap pt-1">
                  <span className="text-[10px] font-mono uppercase text-zinc-400">Variables:</span>
                  {Object.keys(tmpl.variables).length === 0 ? (
                    <span className="text-[10px] text-zinc-400 italic">None (Static)</span>
                  ) : (
                    Object.keys(tmpl.variables).map((v) => (
                      <span
                        key={v}
                        className="px-1.5 py-0.5 text-[10px] font-mono bg-primary/10 text-primary rounded border border-primary/20"
                      >
                        {`{#${v}#}`}
                      </span>
                    ))
                  )}
                </div>

                {/* Action Bar */}
                <div className="flex items-center justify-between pt-2 border-t border-zinc-100 dark:border-zinc-800/80">
                  <span className="text-[10px] font-mono text-zinc-400">
                    Language: {tmpl.language.toUpperCase()}
                  </span>
                  <Link href={`/messaging/composer?template=${tmpl.id}`}>
                    <Button variant="ghost" size="sm" className="h-7 text-xs gap-1 text-primary hover:text-primary">
                      <Send className="h-3 w-3" />
                      Use in Composer
                    </Button>
                  </Link>
                </div>
              </CardContent>
            </Card>
          ))
        )}
      </div>

      {/* Create Template Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-in fade-in duration-200">
          <Card className="w-full max-w-xl max-h-[90vh] overflow-y-auto border-zinc-200 dark:border-zinc-800 shadow-2xl">
            <CardHeader className="pb-3 border-b border-zinc-200 dark:border-zinc-800">
              <CardTitle className="text-base font-semibold">Register New Communication Template</CardTitle>
              <CardDescription className="text-xs">
                Submit templates for DLT regulatory registration (SMS) or WhatsApp Business approval.
              </CardDescription>
            </CardHeader>
            <form onSubmit={handleCreateSubmit}>
              <CardContent className="space-y-4 pt-4 text-xs">
                {formError && (
                  <div className="p-2.5 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 rounded text-red-700 dark:text-red-400 text-xs flex items-center gap-2">
                    <AlertTriangle className="h-4 w-4 shrink-0" />
                    <span>{formError}</span>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="font-semibold text-zinc-700 dark:text-zinc-300 block mb-1">
                      Channel *
                    </label>
                    <select
                      value={channel}
                      onChange={(e) => setChannel(e.target.value as MessageChannel)}
                      className="w-full p-2 text-xs bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-md"
                    >
                      <option value="sms">SMS (India DLT Compliant)</option>
                      <option value="whatsapp">WhatsApp Business</option>
                      <option value="email">Email</option>
                    </select>
                  </div>

                  <div>
                    <label className="font-semibold text-zinc-700 dark:text-zinc-300 block mb-1">
                      Category *
                    </label>
                    <select
                      value={category}
                      onChange={(e) => setCategory(e.target.value)}
                      className="w-full p-2 text-xs bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-md"
                    >
                      <option value="transactional">Transactional (Service Implicit)</option>
                      <option value="service_explicit">Service Explicit</option>
                      <option value="marketing">Marketing (Promotional)</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="font-semibold text-zinc-700 dark:text-zinc-300 block mb-1">
                    Template Display Name *
                  </label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g., Industrial Steel RFQ Notification"
                    className="w-full p-2 text-xs bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-md"
                  />
                </div>

                {channel === 'sms' && (
                  <div className="grid grid-cols-2 gap-3 p-3 bg-blue-50/50 dark:bg-blue-950/20 border border-blue-200 dark:border-blue-900 rounded-md">
                    <div>
                      <label className="font-semibold text-zinc-700 dark:text-zinc-300 block mb-1">
                        DLT Header / Sender ID *
                      </label>
                      <input
                        type="text"
                        maxLength={6}
                        value={dltHeader}
                        onChange={(e) => setDltHeader(e.target.value.toUpperCase())}
                        placeholder="PRCUEV"
                        className="w-full p-2 text-xs font-mono font-bold uppercase bg-white dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-md"
                      />
                    </div>

                    <div>
                      <label className="font-semibold text-zinc-700 dark:text-zinc-300 block mb-1">
                        19-digit DLT Template ID *
                      </label>
                      <input
                        type="text"
                        value={dltTemplateId}
                        onChange={(e) => setDltTemplateId(e.target.value)}
                        placeholder="1107161829384756201"
                        className="w-full p-2 text-xs font-mono bg-white dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-md"
                      />
                    </div>
                  </div>
                )}

                {channel === 'email' && (
                  <div>
                    <label className="font-semibold text-zinc-700 dark:text-zinc-300 block mb-1">
                      Email Subject Line
                    </label>
                    <input
                      type="text"
                      value={subject}
                      onChange={(e) => setSubject(e.target.value)}
                      placeholder="e.g. Procucev B2B Quotation Update"
                      className="w-full p-2 text-xs bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-md"
                    />
                  </div>
                )}

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="font-semibold text-zinc-700 dark:text-zinc-300">
                      Message Body *
                    </label>
                    <span className="text-[10px] text-zinc-400 font-mono">
                      Use <code className="text-primary font-bold">{'{#var#}'}</code> for dynamic variables
                    </span>
                  </div>
                  <textarea
                    rows={4}
                    value={body}
                    onChange={(e) => setBody(e.target.value)}
                    placeholder={
                      channel === 'sms'
                        ? 'Dear {#contact_name#}, your RFQ for {#product#} is ready on Procucev. - Procucev'
                        : 'Hi {{1}}, thank you for your enquiry regarding {{2}}.'
                    }
                    className="w-full p-2 text-xs bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-md font-sans"
                  />
                </div>

                {body && (
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-[10px] font-mono text-zinc-400">Detected Variables:</span>
                    {extractTemplateVariables(body).length === 0 ? (
                      <span className="text-[10px] text-zinc-400 italic">None</span>
                    ) : (
                      extractTemplateVariables(body).map((v) => (
                        <span
                          key={v}
                          className="px-1.5 py-0.5 text-[10px] font-mono bg-primary/10 text-primary rounded border border-primary/20"
                        >
                          {`{#${v}#}`}
                        </span>
                      ))
                    )}
                  </div>
                )}
              </CardContent>

              <div className="flex items-center justify-end gap-2 p-4 border-t border-zinc-200 dark:border-zinc-800 bg-zinc-50/50 dark:bg-zinc-900/30">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setShowCreateModal(false)}
                  className="h-8 text-xs"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  size="sm"
                  disabled={isPending}
                  className="h-8 text-xs"
                >
                  {isPending ? 'Registering...' : 'Save & Register'}
                </Button>
              </div>
            </form>
          </Card>
        </div>
      )}
    </div>
  );
}
