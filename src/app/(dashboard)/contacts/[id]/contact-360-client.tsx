'use client';

import { useState, useTransition } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import {
  Phone,
  Mail,
  Building2,
  MapPin,
  Calendar,
  Clock,
  MessageSquare,
  PhoneCall,
  Send,
  FileText,
  UserCheck,
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  Plus,
  Flame,
  Snowflake,
  ExternalLink,
  ChevronRight,
  User,
  Tag,
  ArrowLeft,
  History,
  Sparkles,
} from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { formatDate } from '@/lib/utils';
import { updatePlatformStatusAction, UnifiedHistoryItem } from '@/app/actions/contact-actions';
import { sendSingleMessageAction } from '@/app/actions/messaging-actions';
import { ContactHistoryFeed } from '@/components/contacts/contact-history-feed';
import { ContactActionsMenu } from '@/components/contacts/contact-actions-menu';
import { UserRole } from '@/lib/auth/roles';

interface Contact360Props {
  data: {
    contact: {
      id: string;
      contactType: string;
      firstName: string;
      lastName: string;
      salutation?: string | null;
      designation?: string | null;
      primaryPhone: string;
      primaryEmail?: string | null;
      whatsappNumber?: string | null;
      city?: string | null;
      state?: string | null;
      country: string;
      pincode?: string | null;
      lifecycleStage: string;
      leadScore: number;
      tags: string[];
      isDnd: boolean;
      ownerId?: string | null;
      lastContactedAt?: Date | null;
      nextActionAt?: Date | null;
      createdAt: Date;
    };
    company?: {
      id: string;
      name: string;
      gstin?: string | null;
      industry?: string | null;
      annualTurnoverBand?: string | null;
      employeeBand?: string | null;
      city?: string | null;
      state?: string | null;
      website?: string | null;
    } | null;
    platform?: {
      registeredAs: 'none' | 'buyer' | 'seller' | 'both';
      hasRaisedRfq: boolean;
      rfqCount: number;
      interestLevel: 'hot' | 'warm' | 'cold' | 'dead';
      blockerReason?: string | null;
      blockerReasonDetail?: string | null;
      productsTheyBuy?: string | null;
      productsTheySell?: string | null;
      verifiedAt?: Date | null;
    } | null;
    owner?: {
      id: string;
      firstName: string;
      lastName: string;
      email: string;
    } | null;
    recentCalls: Array<{
      id: string;
      direction: string;
      status: string;
      durationSeconds: number;
      notes?: string | null;
      createdAt: Date;
    }>;
    followUps: Array<{
      id: string;
      dueAt: Date;
      channel: string;
      purpose: string;
      status: string;
      notes?: string | null;
    }>;
    timeline?: UnifiedHistoryItem[];
  };
  currentUserRole: UserRole;
  callers: Array<{ id: string; name: string }>;
}

export function Contact360Client({ data, currentUserRole, callers }: Contact360Props) {
  const { contact, company, platform, owner, recentCalls, followUps } = data;
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<'timeline' | 'calls' | 'followups' | 'notes'>('timeline');
  const [activeSideAction, setActiveSideAction] = useState<'call' | 'whatsapp' | 'sms' | 'email' | 'followup' | 'note' | null>(null);

  // Platform Status Quick-Capture state
  const [registeredAs, setRegisteredAs] = useState(platform?.registeredAs || 'none');
  const [interestLevel, setInterestLevel] = useState(platform?.interestLevel || 'cold');
  const [rfqCount, setRfqCount] = useState(platform?.rfqCount || 0);
  const [productsBuy, setProductsBuy] = useState(platform?.productsTheyBuy || '');
  const [productsSell, setProductsSell] = useState(platform?.productsTheySell || '');
  const [blockerReason, setBlockerReason] = useState(platform?.blockerReason || '');
  const [isSavingStatus, startTransition] = useTransition();
  const [statusSavedNotice, setStatusSavedNotice] = useState(false);

  // Email action state
  const [emailSubject, setEmailSubject] = useState(`Procucev Inquiry — ${company?.name || 'Industrial Procurement'}`);
  const [emailBody, setEmailBody] = useState(`Dear ${contact.firstName},\n\nWe are following up regarding your industrial procurement requirements on Procucev.\n\nPlease let us know if we can share our accredited supplier catalog or facilitate a spot RFQ quotation.\n\nBest regards,\nProcucev Procurement Desk`);
  const [isSendingEmail, setIsSendingEmail] = useState(false);
  const [emailStatusNotice, setEmailStatusNotice] = useState<{ success: boolean; message: string } | null>(null);

  const handleSendEmail = async () => {
    if (!contact.primaryEmail || !emailSubject.trim() || !emailBody.trim()) return;
    setIsSendingEmail(true);
    setEmailStatusNotice(null);
    try {
      const res = await sendSingleMessageAction({
        contactId: contact.id,
        channel: 'email',
        toAddress: contact.primaryEmail,
        subject: emailSubject,
        body: emailBody,
      });

      if (res.success) {
        setEmailStatusNotice({ success: true, message: 'Email dispatched via Apollo gateway!' });
        setTimeout(() => {
          setActiveSideAction(null);
          setEmailStatusNotice(null);
        }, 2000);
      } else {
        setEmailStatusNotice({ success: false, message: res.error || 'Email dispatch failed.' });
      }
    } catch (err: unknown) {
      setEmailStatusNotice({
        success: false,
        message: err instanceof Error ? err.message : 'Failed to send email',
      });
    } finally {
      setIsSendingEmail(false);
    }
  };

  const handleSavePlatformStatus = () => {
    startTransition(async () => {
      await updatePlatformStatusAction({
        contactId: contact.id,
        registeredAs,
        hasRaisedRfq: rfqCount > 0,
        rfqCount,
        interestLevel,
        productsTheyBuy: productsBuy,
        productsTheySell: productsSell,
        blockerReason,
      });
      setStatusSavedNotice(true);
      setTimeout(() => setStatusSavedNotice(false), 3000);
    });
  };

  return (
    <div className="space-y-3">
      {/* Top Breadcrumb & Quick Actions Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="flex items-center gap-2">
          <Link
            href="/contacts"
            className="inline-flex items-center gap-1 text-xs text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Contacts
          </Link>
          <span className="text-zinc-400">/</span>
          <span className="text-xs font-semibold text-zinc-800 dark:text-zinc-200">
            {contact.firstName} {contact.lastName}
          </span>
          <Badge
            variant={
              contact.contactType === 'buyer'
                ? 'blue'
                : contact.contactType === 'seller'
                ? 'purple'
                : 'secondary'
            }
          >
            {contact.contactType}
          </Badge>
          {contact.isDnd && <Badge variant="destructive">India DND Active</Badge>}
        </div>

        {/* Right Action Trigger Buttons */}
        <div className="flex items-center gap-2">
          <Button
            size="sm"
            onClick={() => setActiveSideAction('call')}
            className="h-8 bg-emerald-600 hover:bg-emerald-700 text-white text-xs flex items-center gap-1.5 shadow-sm"
          >
            <PhoneCall className="w-3.5 h-3.5" />
            Call Now
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() => setActiveSideAction('whatsapp')}
            className="h-8 text-xs flex items-center gap-1.5 border-emerald-600 text-emerald-700 dark:text-emerald-400"
          >
            <MessageSquare className="w-3.5 h-3.5" />
            WhatsApp
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() => setActiveSideAction('sms')}
            className="h-8 text-xs flex items-center gap-1.5"
          >
            <Send className="w-3.5 h-3.5" />
            DLT SMS
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() => setActiveSideAction('email')}
            className="h-8 text-xs flex items-center gap-1.5 border-purple-600 text-purple-700 dark:text-purple-400 hover:bg-purple-50 dark:hover:bg-purple-950/40"
          >
            <Mail className="w-3.5 h-3.5 text-purple-600" />
            Send Email
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() => setActiveSideAction('followup')}
            className="h-8 text-xs flex items-center gap-1.5"
          >
            <Calendar className="w-3.5 h-3.5" />
            Add Follow-up
          </Button>

          <ContactActionsMenu
            contactId={contact.id}
            contactName={`${contact.firstName} ${contact.lastName}`.trim()}
            ownerId={contact.ownerId}
            callers={callers}
            currentUserRole={currentUserRole}
            onDeleted={() => router.push('/contacts')}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* LEFT 2 COLS: Identity, Company & Platform Status */}
        <div className="lg:col-span-2 space-y-6">
          {/* Identity & Company Card */}
          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-start justify-between">
                <div>
                  <h2 className="text-lg font-bold text-zinc-900 dark:text-zinc-50">
                    {contact.firstName} {contact.lastName}
                  </h2>
                  <p className="text-xs text-zinc-500 mt-0.5">
                    {contact.designation || 'Key Decision Maker'} ·{' '}
                    <strong className="text-zinc-800 dark:text-zinc-200">
                      {company?.name || 'Independent Company'}
                    </strong>
                  </p>
                </div>
                <div className="text-right">
                  <span className="text-[10px] text-zinc-400 block uppercase font-bold">Assigned Caller</span>
                  <span className="text-xs font-semibold text-zinc-800 dark:text-zinc-200">
                    {owner ? `${owner.firstName} ${owner.lastName}` : 'Unassigned'}
                  </span>
                </div>
              </div>
            </CardHeader>

            <CardContent className="space-y-4 pt-0 text-xs">
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 p-3 rounded-lg bg-zinc-50 dark:bg-zinc-800/40 border border-zinc-100 dark:border-zinc-800 font-sans">
                <div>
                  <span className="text-[10px] text-zinc-400 uppercase font-bold block">Mobile (E.164)</span>
                  <span className="font-mono font-medium text-zinc-900 dark:text-zinc-100">
                    {contact.primaryPhone}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] text-zinc-400 uppercase font-bold block">Corporate Email</span>
                  <span className="text-zinc-800 dark:text-zinc-200 truncate block">
                    {contact.primaryEmail || '-'}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] text-zinc-400 uppercase font-bold block">Location</span>
                  <span className="text-zinc-800 dark:text-zinc-200">
                    {[contact.city, contact.state].filter(Boolean).join(', ') || 'India'}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] text-zinc-400 uppercase font-bold block">GSTIN</span>
                  <span className="font-mono text-zinc-800 dark:text-zinc-200">
                    {company?.gstin || '-'}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] text-zinc-400 uppercase font-bold block">Industry Sector</span>
                  <span className="text-zinc-800 dark:text-zinc-200">
                    {company?.industry || 'Industrial Goods'}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] text-zinc-400 uppercase font-bold block">Lifecycle Stage</span>
                  <span className="capitalize font-semibold text-blue-600 dark:text-blue-400">
                    {contact.lifecycleStage}
                  </span>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Platform Intelligence Quick-Capture Card */}
          <Card className="border-blue-200 dark:border-blue-900/60 shadow-sm">
            <CardHeader className="pb-3 border-b border-blue-100 dark:border-blue-900/40 bg-blue-50/30 dark:bg-blue-950/20">
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle className="text-sm flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-blue-600" />
                    Marketplace Intelligence & Reported State
                  </CardTitle>
                </div>

                {/* Prominently Highlighted Verification Date */}
                <div className="px-2.5 py-1 rounded bg-white dark:bg-zinc-800 border border-blue-200 dark:border-blue-800 text-[11px] text-zinc-700 dark:text-zinc-300 flex items-center gap-1.5 shadow-xs">
                  <Clock className="w-3.5 h-3.5 text-blue-600" />
                  <span>
                    Last Verified:{' '}
                    <strong className="text-zinc-900 dark:text-zinc-100">
                      {formatDate(platform?.verifiedAt)}
                    </strong>
                  </span>
                </div>
              </div>
            </CardHeader>

            <CardContent className="p-4 space-y-4 text-xs">
              {statusSavedNotice && (
                <div className="p-2.5 rounded bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 text-emerald-800 dark:text-emerald-200 flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  Platform status intelligence saved and verified!
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-zinc-700 dark:text-zinc-300 font-medium mb-1">
                    Registered On Procucev As
                  </label>
                  <select
                    value={registeredAs}
                    onChange={(e) => setRegisteredAs(e.target.value as 'none' | 'buyer' | 'seller' | 'both')}
                    className="w-full h-8 px-2 text-xs rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800"
                  >
                    <option value="none">Not Registered</option>
                    <option value="buyer">Registered Buyer</option>
                    <option value="seller">Registered Seller</option>
                    <option value="both">Both Buyer & Seller</option>
                  </select>
                </div>

                <div>
                  <label className="block text-zinc-700 dark:text-zinc-300 font-medium mb-1">
                    RFQs Raised Count
                  </label>
                  <input
                    type="number"
                    value={rfqCount}
                    onChange={(e) => setRfqCount(parseInt(e.target.value) || 0)}
                    min={0}
                    className="w-full h-8 px-2 text-xs rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800"
                  />
                </div>

                <div>
                  <label className="block text-zinc-700 dark:text-zinc-300 font-medium mb-1">
                    Procurement Interest Level
                  </label>
                  <select
                    value={interestLevel}
                    onChange={(e) => setInterestLevel(e.target.value as 'hot' | 'warm' | 'cold' | 'dead')}
                    className="w-full h-8 px-2 text-xs rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800"
                  >
                    <option value="hot">🔥 Hot (Immediate Demand)</option>
                    <option value="warm">⚡ Warm (Future RFQ)</option>
                    <option value="cold">❄️ Cold (Nurture)</option>
                    <option value="dead">❌ Dead / Not Interested</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-zinc-700 dark:text-zinc-300 font-medium mb-1">
                    What Products Do They Procure / Buy?
                  </label>
                  <textarea
                    rows={2}
                    value={productsBuy}
                    onChange={(e) => setProductsBuy(e.target.value)}
                    placeholder="e.g. Mild steel plates, hydraulic cylinders, fasteners..."
                    className="w-full p-2 text-xs rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 resize-none"
                  />
                </div>

                <div>
                  <label className="block text-zinc-700 dark:text-zinc-300 font-medium mb-1">
                    What Products Do They Supply / Sell?
                  </label>
                  <textarea
                    rows={2}
                    value={productsSell}
                    onChange={(e) => setProductsSell(e.target.value)}
                    placeholder="e.g. CNC turned components, forged flanges..."
                    className="w-full p-2 text-xs rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 resize-none"
                  />
                </div>
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-zinc-100 dark:border-zinc-800">
                <span className="text-[11px] text-zinc-400">
                  Saving automatically timestamps verification by current user
                </span>
                <Button
                  size="sm"
                  onClick={handleSavePlatformStatus}
                  disabled={isSavingStatus}
                  className="bg-blue-600 hover:bg-blue-700 text-white text-xs"
                >
                  {isSavingStatus ? 'Updating...' : 'Save & Verify Intelligence'}
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* Complete History, Communications & Remarks */}
          <Card>
            <CardHeader className="pb-3 border-b border-zinc-200 dark:border-zinc-800">
              <div>
                <CardTitle className="text-sm font-bold flex items-center gap-2">
                  <History className="w-4 h-4 text-blue-600" />
                  Complete History, Communications & Internal Changes
                </CardTitle>
              </div>
            </CardHeader>

            <CardContent className="p-4">
              <ContactHistoryFeed
                contactId={contact.id}
                initialTimeline={data.timeline || []}
                currentUserRole={currentUserRole}
              />
            </CardContent>
          </Card>
        </div>

        {/* RIGHT COL: Side Sheets & Action Drawer */}
        <div className="space-y-6">
          {/* Quick Action Simulator Card */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm">Action Console</CardTitle>
            </CardHeader>
            <CardContent className="p-4 pt-0 text-xs">
              {activeSideAction === 'call' && (
                <div className="space-y-3 p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800">
                  <div className="flex items-center gap-2 text-emerald-800 dark:text-emerald-200 font-bold">
                    <PhoneCall className="w-4 h-4" />
                    Dialing via ICS Provider (Phase 3)
                  </div>
                  <p className="text-[11px] text-emerald-700 dark:text-emerald-300">
                    Connecting to {contact.primaryPhone}... Live telemetry will display in the Calling Console.
                  </p>
                  <Button size="sm" className="w-full bg-emerald-600 hover:bg-emerald-700 text-white text-xs">
                    Simulate Call Connected
                  </Button>
                </div>
              )}

              {activeSideAction === 'whatsapp' && (
                <div className="space-y-3 p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800">
                  <div className="flex items-center gap-2 text-emerald-800 dark:text-emerald-200 font-bold">
                    <MessageSquare className="w-4 h-4" />
                    WhatsApp Business Template (Phase 4)
                  </div>
                  <p className="text-[11px] text-emerald-700 dark:text-emerald-300">
                    Pre-approved template messaging respecting 24-hour service window.
                  </p>
                  <select className="w-full h-8 px-2 text-xs rounded border border-emerald-300 dark:border-emerald-700 bg-white dark:bg-zinc-800">
                    <option>procucev_rfq_invitation_v1</option>
                    <option>procucev_seller_quote_alert</option>
                  </select>
                  <Button size="sm" className="w-full bg-emerald-600 hover:bg-emerald-700 text-white text-xs">
                    Dispatch WhatsApp
                  </Button>
                </div>
              )}

              {activeSideAction === 'sms' && (
                <div className="space-y-3 p-3 rounded-lg bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800">
                  <div className="flex items-center gap-2 text-blue-800 dark:text-blue-200 font-bold">
                    <Send className="w-4 h-4" />
                    DLT Registered SMS (Phase 4)
                  </div>
                  <p className="text-[11px] text-blue-700 dark:text-blue-300">
                    Checked against India DND registry. Header: PRCUEV
                  </p>
                  <select className="w-full h-8 px-2 text-xs rounded border border-blue-300 dark:border-blue-700 bg-white dark:bg-zinc-800">
                    <option>DLT-1207161829000054321 (RFQ Notification)</option>
                    <option>DLT-1207161829000054322 (Buyer Demo Reminder)</option>
                  </select>
                  <Button size="sm" className="w-full bg-blue-600 hover:bg-blue-700 text-white text-xs">
                    Send DLT SMS
                  </Button>
                </div>
              )}

              {activeSideAction === 'followup' && (
                <div className="space-y-3 p-3 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800">
                  <div className="flex items-center gap-2 text-amber-800 dark:text-amber-200 font-bold">
                    <Calendar className="w-4 h-4" />
                    Schedule Follow-up (Phase 3)
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    <Button variant="outline" size="sm" className="text-[10px] h-6">+2 Hours</Button>
                    <Button variant="outline" size="sm" className="text-[10px] h-6">Tomorrow 10am</Button>
                    <Button variant="outline" size="sm" className="text-[10px] h-6">+3 Days</Button>
                    <Button variant="outline" size="sm" className="text-[10px] h-6">+1 Week</Button>
                  </div>
                  <input
                    type="text"
                    placeholder="Purpose of follow-up..."
                    className="w-full h-8 px-2 text-xs rounded border border-amber-300 dark:border-amber-700 bg-white dark:bg-zinc-800"
                  />
                  <Button size="sm" className="w-full bg-amber-600 hover:bg-amber-700 text-white text-xs">
                    Save Follow-up Task
                  </Button>
                </div>
              )}

              {activeSideAction === 'email' && (
                <div className="space-y-3 p-3 rounded-lg bg-purple-50 dark:bg-purple-950/40 border border-purple-200 dark:border-purple-800">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 text-purple-900 dark:text-purple-200 font-bold">
                      <Mail className="w-4 h-4 text-purple-600" />
                      Direct Corporate Email (Apollo)
                    </div>
                    <Badge variant="outline" className="text-[10px] bg-purple-100 dark:bg-purple-900 text-purple-700 dark:text-purple-300 font-mono">
                      outreach@procucev.com
                    </Badge>
                  </div>

                  {!contact.primaryEmail ? (
                    <div className="p-2.5 rounded bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-[11px] text-amber-800 dark:text-amber-300 space-y-2">
                      <p>This contact does not have a verified corporate email yet.</p>
                      <Link href="/campaigns/apollo">
                        <Button size="sm" variant="outline" className="h-7 text-xs w-full gap-1 border-purple-400 text-purple-700">
                          <Sparkles className="w-3 h-3" />
                          Enrich Contact via Apollo.io
                        </Button>
                      </Link>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      <div>
                        <span className="text-[10px] text-zinc-500 font-medium">To Recipient:</span>
                        <div className="font-mono text-[11px] text-zinc-800 dark:text-zinc-200 truncate">
                          {contact.primaryEmail}
                        </div>
                      </div>

                      <div className="space-y-1">
                        <span className="text-[10px] text-zinc-500 font-medium">Subject:</span>
                        <input
                          type="text"
                          placeholder="Email subject..."
                          value={emailSubject}
                          onChange={(e) => setEmailSubject(e.target.value)}
                          className="w-full h-8 px-2 text-xs rounded border border-purple-300 dark:border-purple-700 bg-white dark:bg-zinc-800 focus:outline-none focus:ring-1 focus:ring-purple-500"
                        />
                      </div>

                      <div className="space-y-1">
                        <span className="text-[10px] text-zinc-500 font-medium">Body:</span>
                        <textarea
                          rows={4}
                          placeholder="Type email message..."
                          value={emailBody}
                          onChange={(e) => setEmailBody(e.target.value)}
                          className="w-full p-2 text-xs rounded border border-purple-300 dark:border-purple-700 bg-white dark:bg-zinc-800 focus:outline-none focus:ring-1 focus:ring-purple-500 font-sans"
                        />
                      </div>

                      {emailStatusNotice && (
                        <div
                          className={`p-2 rounded text-[11px] ${
                            emailStatusNotice.success
                              ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                              : 'bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300'
                          }`}
                        >
                          {emailStatusNotice.message}
                        </div>
                      )}

                      <Button
                        size="sm"
                        onClick={handleSendEmail}
                        disabled={isSendingEmail || !emailSubject.trim() || !emailBody.trim()}
                        className="w-full bg-purple-600 hover:bg-purple-700 text-white text-xs gap-1.5"
                      >
                        <Mail className="w-3.5 h-3.5" />
                        {isSendingEmail ? 'Dispatching via Apollo...' : 'Send via Apollo Mailbox'}
                      </Button>
                    </div>
                  )}
                </div>
              )}

              {!activeSideAction && (
                <div className="p-4 text-center text-zinc-400 space-y-1">
                  <Clock className="w-6 h-6 mx-auto text-zinc-300" />
                  <p>Click any action above to open operational side sheet.</p>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Compliance & Audit Footprint */}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-xs font-semibold text-zinc-500 uppercase tracking-wider">
                India Telecom Compliance & Audit
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-xs text-zinc-600 dark:text-zinc-400">
              <div className="flex items-center justify-between">
                <span>DND Registry Status:</span>
                <span className={contact.isDnd ? 'text-red-500 font-bold' : 'text-emerald-500 font-bold'}>
                  {contact.isDnd ? 'Blocked (DND)' : 'Clear to Call'}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span>Phone Validation:</span>
                <span className="text-emerald-500 font-bold">Valid E.164 (+91)</span>
              </div>
              <div className="flex items-center justify-between">
                <span>Email Validation:</span>
                <span>{contact.primaryEmail ? 'Valid Syntax' : 'No Email'}</span>
              </div>
              <div className="pt-2 border-t border-zinc-100 dark:border-zinc-800 text-[10px] text-zinc-400">
                Contact ID: <code className="font-mono">{contact.id.slice(0, 12)}...</code>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
