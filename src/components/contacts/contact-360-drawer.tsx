'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  X,
  ExternalLink,
  Phone,
  Mail,
  Building2,
  MapPin,
  Calendar,
  Clock,
  MessageSquare,
  PhoneCall,
  FileText,
  UserCheck,
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  Flame,
  Snowflake,
  User,
  Tag,
  Briefcase,
  Layers,
  History,
  Send,
  Loader2,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { formatDate } from '@/lib/utils';
import { formatCallDuration } from '@/lib/calling/rules';
import { getContact360 } from '@/app/actions/contact-actions';
import { ContactHistoryFeed } from '@/components/contacts/contact-history-feed';
import { ContactActionsMenu } from '@/components/contacts/contact-actions-menu';
import { UserRole } from '@/lib/auth/roles';

interface Contact360DrawerProps {
  contactId: string | null;
  onClose: () => void;
  currentUserRole: UserRole;
  callers?: Array<{ id: string; name: string }>;
  onContactDeleted?: (contactId: string) => void;
  onContactAssigned?: (contactId: string, newOwnerId?: string | null) => void;
}

type SubTab = 'overview' | 'platform' | 'history';

export function Contact360Drawer({
  contactId,
  onClose,
  currentUserRole,
  callers = [],
  onContactDeleted,
  onContactAssigned,
}: Contact360DrawerProps) {
  const [activeTab, setActiveTab] = useState<SubTab>('overview');
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);

  const loadContactData = () => {
    if (!contactId) return;
    getContact360(contactId)
      .then((res) => {
        setData(res);
      })
      .catch((err) => {
        console.error('Failed to reload contact 360:', err);
      });
  };

  // Load contact 360 data whenever contactId changes
  useEffect(() => {
    if (!contactId) return;

    let isCancelled = false;
    setLoading(true);
    setError(null);

    getContact360(contactId)
      .then((res) => {
        if (!isCancelled) {
          setData(res);
          setLoading(false);
        }
      })
      .catch((err) => {
        if (!isCancelled) {
          console.error('Failed to load contact 360:', err);
          setError('Failed to load prospect details.');
          setLoading(false);
        }
      });

    return () => {
      isCancelled = true;
    };
  }, [contactId]);

  // Keyboard shortcut: Escape to close
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  if (!contactId) return null;

  const contact = data?.contact;
  const company = data?.company;
  const platform = data?.platform;
  const owner = data?.owner;
  const recentCalls = data?.recentCalls || [];
  const followUps = data?.followUps || [];

  return (
    <div className="fixed inset-0 z-50 overflow-hidden font-sans">
      {/* Dimmed Backdrop */}
      <div
        className="fixed inset-0 bg-black/40 backdrop-blur-[2px] transition-opacity animate-in fade-in duration-200"
        onClick={onClose}
      />

      {/* Slide-over Drawer Panel */}
      <div className="fixed inset-y-0 right-0 max-w-2xl w-full bg-white dark:bg-zinc-900 border-l border-zinc-200 dark:border-zinc-800 shadow-2xl flex flex-col z-50 animate-in slide-in-from-right duration-250 ease-out">
        {/* Drawer Header */}
        <div className="p-4 border-b border-zinc-200 dark:border-zinc-800 bg-zinc-50/80 dark:bg-zinc-900/80 flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 flex-wrap mb-1">
              <Badge
                variant={
                  contact?.contactType === 'buyer'
                    ? 'blue'
                    : contact?.contactType === 'seller'
                    ? 'purple'
                    : 'secondary'
                }
                className="capitalize text-[10px]"
              >
                {contact?.contactType || 'Contact'}
              </Badge>
              {contact?.isDnd && (
                <Badge variant="destructive" className="text-[10px]">
                  DND Active
                </Badge>
              )}
              {platform?.interestLevel && (
                <Badge
                  variant={
                    platform.interestLevel === 'hot'
                      ? 'blue'
                      : platform.interestLevel === 'warm'
                      ? 'purple'
                      : 'outline'
                  }
                  className="capitalize text-[10px] flex items-center gap-1"
                >
                  {platform.interestLevel === 'hot' ? (
                    <Flame className="w-2.5 h-2.5 text-amber-500" />
                  ) : (
                    <Snowflake className="w-2.5 h-2.5 text-blue-400" />
                  )}
                  {platform.interestLevel} Lead
                </Badge>
              )}
              {contact?.leadScore != null && (
                <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 font-semibold">
                  Score: {contact.leadScore}
                </span>
              )}
            </div>

            <h2 className="text-base font-bold text-zinc-900 dark:text-zinc-50 truncate">
              {contact ? `${contact.firstName} ${contact.lastName}` : 'Prospect 360'}
            </h2>
            <p className="text-xs text-zinc-500 truncate mt-0.5">
              {contact?.designation || 'Key Decision Maker'} ·{' '}
              <span className="font-semibold text-zinc-700 dark:text-zinc-300">
                {company?.name || 'Independent Enterprise'}
              </span>
            </p>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <Link
              href={`/contacts/${contactId}`}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 text-xs font-medium hover:bg-zinc-100 dark:hover:bg-zinc-700 transition-colors"
              title="Open full page in separate route"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              Full Page
            </Link>

            {contact && (
              <ContactActionsMenu
                contactId={contactId}
                contactName={`${contact.firstName} ${contact.lastName}`.trim()}
                ownerId={contact.ownerId}
                callers={callers}
                currentUserRole={currentUserRole}
                onAssigned={(newOwnerId) => {
                  loadContactData();
                  onContactAssigned?.(contactId, newOwnerId);
                }}
                onDeleted={(deletedId) => {
                  onContactDeleted?.(deletedId);
                  onClose();
                }}
              />
            )}

            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-md text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
              title="Close (Esc)"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Subtabs Navigation */}
        <div className="px-4 border-b border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 flex items-center gap-1 overflow-x-auto no-scrollbar">
          {[
            { id: 'overview', label: 'Overview', icon: Building2 },
            { id: 'platform', label: 'Platform & RFQ', icon: Layers },
            {
              id: 'history',
              label: `History & Remarks (${data?.timeline?.length || 0})`,
              icon: History,
            },
          ].map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id as SubTab)}
                className={`py-2.5 px-3 text-xs font-medium border-b-2 flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                  isActive
                    ? 'border-blue-600 text-blue-600 dark:text-blue-400 font-semibold'
                    : 'border-transparent text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Drawer Body */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {loading ? (
            <div className="flex flex-col items-center justify-center h-64 gap-2 text-zinc-400">
              <Loader2 className="w-6 h-6 animate-spin text-blue-600" />
              <span className="text-xs">Loading 360 profile...</span>
            </div>
          ) : error ? (
            <div className="p-4 rounded-lg bg-red-50 text-red-700 border border-red-200 text-xs">
              {error}
            </div>
          ) : (
            <>
              {/* SUBTAB 1: OVERVIEW & COMPANY */}
              {activeTab === 'overview' && (
                <div className="space-y-4">
                  {/* Quick Contact Info Cards */}
                  <div className="grid grid-cols-2 gap-3 text-xs">
                    <div className="p-3 rounded-lg bg-zinc-50 dark:bg-zinc-800/40 border border-zinc-200 dark:border-zinc-800 space-y-1">
                      <span className="text-[10px] text-zinc-400 uppercase font-bold block">
                        Mobile Phone
                      </span>
                      <div className="flex items-center justify-between">
                        <span className="font-mono font-semibold text-zinc-900 dark:text-zinc-100">
                          {contact?.primaryPhone}
                        </span>
                        <a
                          href={`tel:${contact?.primaryPhone}`}
                          className="text-blue-600 hover:text-blue-700"
                          title="Dial phone"
                        >
                          <Phone className="w-3.5 h-3.5" />
                        </a>
                      </div>
                    </div>

                    <div className="p-3 rounded-lg bg-zinc-50 dark:bg-zinc-800/40 border border-zinc-200 dark:border-zinc-800 space-y-1">
                      <span className="text-[10px] text-zinc-400 uppercase font-bold block">
                        Email Address
                      </span>
                      <div className="flex items-center justify-between">
                        <span className="text-zinc-800 dark:text-zinc-200 truncate max-w-[170px]">
                          {contact?.primaryEmail || '—'}
                        </span>
                        {contact?.primaryEmail && (
                          <a
                            href={`mailto:${contact?.primaryEmail}`}
                            className="text-blue-600 hover:text-blue-700"
                            title="Send email"
                          >
                            <Mail className="w-3.5 h-3.5" />
                          </a>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Company & Enterprise Details */}
                  <div className="p-3.5 rounded-lg border border-zinc-200 dark:border-zinc-800 space-y-3 bg-white dark:bg-zinc-900 text-xs">
                    <h3 className="font-semibold text-zinc-900 dark:text-zinc-100 flex items-center gap-1.5 text-xs">
                      <Building2 className="w-4 h-4 text-zinc-500" />
                      Company & Business Intelligence
                    </h3>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <span className="text-[10px] text-zinc-400 uppercase font-bold block">
                          Company Name
                        </span>
                        <span className="font-medium text-zinc-800 dark:text-zinc-200">
                          {company?.name || 'Independent Company'}
                        </span>
                      </div>
                      <div>
                        <span className="text-[10px] text-zinc-400 uppercase font-bold block">
                          Industry Sector
                        </span>
                        <span className="text-zinc-800 dark:text-zinc-200">
                          {company?.industry || 'Manufacturing'}
                        </span>
                      </div>
                      <div>
                        <span className="text-[10px] text-zinc-400 uppercase font-bold block">
                          GSTIN / Tax ID
                        </span>
                        <span className="font-mono text-zinc-800 dark:text-zinc-200">
                          {company?.gstin || '27AABCU9603R1ZM (Sample)'}
                        </span>
                      </div>
                      <div>
                        <span className="text-[10px] text-zinc-400 uppercase font-bold block">
                          Turnover Band
                        </span>
                        <span className="text-zinc-800 dark:text-zinc-200">
                          {company?.annualTurnoverBand || '₹25 Cr - ₹100 Cr'}
                        </span>
                      </div>
                      <div className="col-span-2">
                        <span className="text-[10px] text-zinc-400 uppercase font-bold block">
                          Operating Location
                        </span>
                        <span className="text-zinc-800 dark:text-zinc-200 flex items-center gap-1 mt-0.5">
                          <MapPin className="w-3 h-3 text-zinc-400" />
                          {[contact?.city, contact?.state, contact?.country || 'India']
                            .filter(Boolean)
                            .join(', ')}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Account Owner & Stage */}
                  <div className="p-3.5 rounded-lg border border-zinc-200 dark:border-zinc-800 space-y-2 bg-white dark:bg-zinc-900 text-xs">
                    <h3 className="font-semibold text-zinc-900 dark:text-zinc-100 flex items-center gap-1.5 text-xs">
                      <User className="w-4 h-4 text-zinc-500" />
                      Ownership & CRM Lifecycle
                    </h3>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <span className="text-[10px] text-zinc-400 uppercase font-bold block">
                          Assigned Rep
                        </span>
                        <span className="font-medium text-zinc-800 dark:text-zinc-200">
                          {owner ? `${owner.firstName} ${owner.lastName}` : 'Unassigned'}
                        </span>
                      </div>
                      <div>
                        <span className="text-[10px] text-zinc-400 uppercase font-bold block">
                          Lifecycle Stage
                        </span>
                        <Badge variant="outline" className="text-[10px] capitalize font-mono">
                          {contact?.lifecycleStage || 'Lead'}
                        </Badge>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* SUBTAB 2: PLATFORM & RFQ INTEL */}
              {activeTab === 'platform' && (
                <div className="space-y-3.5 text-xs">
                  <div className="p-3.5 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 space-y-3">
                    <div className="flex items-center justify-between">
                      <h3 className="font-semibold text-zinc-900 dark:text-zinc-100 flex items-center gap-1.5">
                        <Layers className="w-4 h-4 text-blue-600" />
                        {contact?.contactType === 'buyer'
                          ? 'Buyer Procurement & RFQ Profile'
                          : contact?.contactType === 'seller'
                          ? 'Seller Marketplace & Quotation Profile'
                          : 'Marketplace Profile'}
                      </h3>
                      <Badge
                        variant={platform?.registeredAs !== 'none' ? 'blue' : 'secondary'}
                        className="capitalize"
                      >
                        {platform?.registeredAs && platform.registeredAs !== 'none'
                          ? `Registered as ${platform.registeredAs}`
                          : 'Unregistered'}
                      </Badge>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      {/* Registration Date */}
                      <div>
                        <span className="text-[10px] text-zinc-400 uppercase font-bold block">
                          {contact?.contactType === 'seller' ? 'Seller Registration Date' : 'Buyer Registration Date'}
                        </span>
                        <span className="text-zinc-800 dark:text-zinc-200 font-mono font-medium block mt-0.5">
                          {platform?.registeredAt ? formatDate(platform.registeredAt) : 'Not Registered'}
                        </span>
                      </div>

                      {/* Buyer Section: RFQ Status & Count */}
                      {contact?.contactType !== 'seller' && (
                        <div>
                          <span className="text-[10px] text-zinc-400 uppercase font-bold block">
                            Buyer RFQ Status
                          </span>
                          <div className="flex items-center gap-1.5 mt-0.5">
                            <Badge variant={platform?.hasRaisedRfq ? 'blue' : 'outline'}>
                              {platform?.hasRaisedRfq ? 'RFQ Raised' : 'No RFQ'}
                            </Badge>
                            {platform?.hasRaisedRfq && (
                              <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-blue-300 font-bold">
                                Count: {platform?.rfqCount || 1}
                              </span>
                            )}
                          </div>
                        </div>
                      )}

                      {/* Buyer Section: Last RFQ Raised Date */}
                      {contact?.contactType !== 'seller' && (
                        <div>
                          <span className="text-[10px] text-zinc-400 uppercase font-bold block">
                            Last RFQ Raised Date
                          </span>
                          <span className="text-zinc-800 dark:text-zinc-200 font-mono font-medium block mt-0.5">
                            {platform?.lastRfqAt
                              ? formatDate(platform.lastRfqAt)
                              : platform?.firstRfqAt
                              ? formatDate(platform.firstRfqAt)
                              : '—'}
                          </span>
                        </div>
                      )}

                      {/* Seller Section: Quotation Status & Count */}
                      {contact?.contactType !== 'buyer' && (
                        <div>
                          <span className="text-[10px] text-zinc-400 uppercase font-bold block">
                            Seller Quote Status
                          </span>
                          <div className="flex items-center gap-1.5 mt-0.5">
                            <Badge variant={platform?.hasQuoted ? 'purple' : 'outline'}>
                              {platform?.hasQuoted ? 'Quoted to RFQ' : 'No Quotes'}
                            </Badge>
                            {platform?.hasQuoted && (
                              <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-purple-100 dark:bg-purple-950 text-purple-700 dark:text-purple-300 font-bold">
                                Count: {platform?.quoteCount || 1}
                              </span>
                            )}
                          </div>
                        </div>
                      )}

                      {/* Seller Section: Quotation Sent Date */}
                      {contact?.contactType !== 'buyer' && (
                        <div>
                          <span className="text-[10px] text-zinc-400 uppercase font-bold block">
                            Quotation Sent Date
                          </span>
                          <span className="text-zinc-800 dark:text-zinc-200 font-mono font-medium block mt-0.5">
                            {platform?.lastQuotedAt ? formatDate(platform.lastQuotedAt) : '—'}
                          </span>
                        </div>
                      )}

                      {/* Seller Section: For Which RFQ */}
                      {contact?.contactType !== 'buyer' && (
                        <div>
                          <span className="text-[10px] text-zinc-400 uppercase font-bold block">
                            Quoted For RFQ Ref
                          </span>
                          <span className="text-zinc-800 dark:text-zinc-200 font-mono font-medium block mt-0.5 truncate" title={platform?.quotedRfqRef || 'General Catalog Quote'}>
                            {platform?.quotedRfqRef || 'General Catalog Quote'}
                          </span>
                        </div>
                      )}

                      {/* Products / Categories they buy (for buyers) */}
                      {contact?.contactType !== 'seller' && (
                        <div className="col-span-2">
                          <span className="text-[10px] text-zinc-400 uppercase font-bold block">
                            RFQ Products / Procurement Items
                          </span>
                          <p className="mt-0.5 text-zinc-800 dark:text-zinc-200 font-medium">
                            {platform?.productsTheyBuy || contact?.products || '—'}
                          </p>
                        </div>
                      )}

                      {/* Products / Catalog they sell (for sellers) */}
                      {contact?.contactType !== 'buyer' && (
                        <div className="col-span-2">
                          <span className="text-[10px] text-zinc-400 uppercase font-bold block">
                            Seller Catalog / Products Quoted
                          </span>
                          <p className="mt-0.5 text-zinc-800 dark:text-zinc-200 font-medium">
                            {platform?.productsTheySell || contact?.products || '—'}
                          </p>
                        </div>
                      )}

                      {platform?.blockerReason && (
                        <div className="col-span-2 p-2.5 rounded bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/60">
                          <span className="text-[10px] text-amber-800 dark:text-amber-300 uppercase font-bold block">
                            Platform Adoption Blocker
                          </span>
                          <p className="text-xs text-amber-900 dark:text-amber-200 mt-0.5">
                            {platform.blockerReason}
                          </p>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* SUBTAB 3: COMPLETE UNIFIED HISTORY, COMMUNICATIONS & REMARKS */}
              {activeTab === 'history' && (
                <ContactHistoryFeed
                  contactId={contactId}
                  initialTimeline={data?.timeline || []}
                  onRemarkAdded={(newRemark) => {
                    setData((prev: any) => {
                      if (!prev) return prev;
                      return {
                        ...prev,
                        timeline: [newRemark, ...(prev.timeline || [])],
                        platform: {
                          ...(prev.platform || {}),
                          lastRemarks: newRemark.description,
                        },
                      };
                    });
                  }}
                />
              )}
            </>
          )}
        </div>

        {/* Drawer Footer Actions */}
        <div className="p-3 border-t border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900/60 flex items-center justify-between gap-2">
          <span className="text-[11px] text-zinc-500">
            ID: <span className="font-mono text-zinc-700 dark:text-zinc-300">{contactId.slice(0, 10)}...</span>
          </span>

          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={onClose}
              className="text-xs"
            >
              Close
            </Button>
            <Link href={`/calling`}>
              <Button
                size="sm"
                className="bg-blue-600 hover:bg-blue-700 text-white text-xs flex items-center gap-1"
              >
                <PhoneCall className="w-3.5 h-3.5" />
                Dial in Console
              </Button>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
