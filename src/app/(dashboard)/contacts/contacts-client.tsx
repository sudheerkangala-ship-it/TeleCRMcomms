'use client';

import { useState, useTransition, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Search,
  Upload,
  GitMerge,
  Download,
  ExternalLink,
  CheckSquare,
  Square,
  Package,
  Calendar,
  Clock,
  PhoneCall,
  FileText,
  ShoppingBag,
  Store,
  Briefcase,
  Layers,
  ShieldCheck,
  Check,
  Edit3,
  X,
  Loader2,
  Trash2,
  Database,
  Users,
  ChevronLeft,
  ChevronRight,
  SlidersHorizontal,
  RefreshCw,
} from 'lucide-react';
import Papa from 'papaparse';
import { toast } from 'sonner';
import { formatDate } from '@/lib/utils';
import { UserRole, hasPermission } from '@/lib/auth/roles';
import {
  reassignContactsAction,
  unassignContactsAction,
  deleteContactsAction,
  getContactsActiveActivitySummary,
  updateContactMarketplaceIntelAction,
  getContactsPaginated,
} from '@/app/actions/contact-actions';
import { CANONICAL_INDIAN_STATES, CANONICAL_HOURLY_SLOTS } from '@/lib/ingest/normalizer';
import { ColumnFilter, type ColumnDefinition } from '@/components/ui/column-filter';
import { Contact360Drawer } from '@/components/contacts/contact-360-drawer';
import { ContactActionsMenu } from '@/components/contacts/contact-actions-menu';

export const CONTACT_COLUMNS: ColumnDefinition[] = [
  { id: 'name', label: 'Name & Title', alwaysVisible: true },
  { id: 'contactType', label: 'Role / Type' },
  { id: 'company', label: 'Company & Industry' },
  { id: 'phone', label: 'Mobile & Location' },
  { id: 'assignee', label: 'Assignee' },
  { id: 'products', label: 'Products' },
  { id: 'lastCall', label: 'Last Call Date' },
  { id: 'followUp', label: 'Follow-up Date' },
  { id: 'slot', label: 'Time Slot' },
  { id: 'connected', label: 'Connected?' },
  { id: 'registration', label: 'Registration' },
  { id: 'rfq', label: 'Buyer RFQs' },
  { id: 'quotes', label: 'Seller Quotes' },
  { id: 'response', label: 'Response' },
  { id: 'remarks', label: 'Remarks' },
  { id: 'view360', label: 'Actions', alwaysVisible: true },
];

export interface ContactRow {
  id: string;
  contactType: string;
  firstName: string;
  lastName: string;
  designation?: string | null;
  primaryPhone: string;
  primaryEmail?: string | null;
  city?: string | null;
  state?: string | null;
  ownerId?: string | null;
  lifecycleStage: string;
  leadScore: number;
  tags: string[];
  isDnd: boolean;
  products?: string | null;
  timeSlot?: string | null;
  followUpDate?: Date | null;
  lastContactedAt?: Date | null;
  companyName?: string | null;
  companyIndustry?: string | null;
  platformRegisteredAs?: string | null;
  platformRfqStatus?: string | null;
  platformHasRfq?: boolean | null;
  platformRfqCount?: number | null;
  platformHasQuoted?: boolean | null;
  platformQuoteCount?: number | null;
  platformInterestLevel?: string | null;
  platformLastConnectedStatus?: string | null;
  platformLastResponse?: string | null;
  platformLastRemarks?: string | null;
  platformVerifiedAt?: Date | null;
  ownerFirstName?: string | null;
  ownerLastName?: string | null;
}

interface ContactsClientProps {
  initialContacts: ContactRow[];
  totalCount: number;
  counts?: { total: number; buyers: number; sellers: number };
  initialTab?: 'all' | 'buyer' | 'seller';
  currentUserRole: UserRole;
  callers: Array<{ id: string; name: string }>;
}

export function ContactsClient({
  initialContacts,
  totalCount,
  counts,
  initialTab = 'all',
  currentUserRole,
  callers,
}: ContactsClientProps) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<'all' | 'buyer' | 'seller'>(initialTab);
  const [contactsList, setContactsList] = useState<ContactRow[]>(initialContacts);
  const [currentTotal, setCurrentTotal] = useState<number>(totalCount);
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [isLoading, setIsLoading] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [drawerContactId, setDrawerContactId] = useState<string | null>(null);
  const [editingContact, setEditingContact] = useState<ContactRow | null>(null);
  const [visibleColumns, setVisibleColumns] = useState<string[]>(() =>
    CONTACT_COLUMNS.map((c) => c.id)
  );

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');
  const [assigneeFilter, setAssigneeFilter] = useState('all');
  const [slotFilter, setSlotFilter] = useState('all');
  const [connectedFilter, setConnectedFilter] = useState('all');
  const [regFilter, setRegFilter] = useState('all');
  const [rfqFilter, setRfqFilter] = useState('all');
  const [quoteFilter, setQuoteFilter] = useState('all');
  const [responseFilter, setResponseFilter] = useState('all');
  const [isPending, startTransition] = useTransition();

  const totalPages = Math.max(1, Math.ceil(currentTotal / 50));

  const fetchContacts = async (
    tab: 'all' | 'buyer' | 'seller',
    page: number,
    query?: string
  ) => {
    setIsLoading(true);
    try {
      const res = await getContactsPaginated({
        limit: 50,
        offset: (page - 1) * 50,
        contactType: tab === 'all' ? undefined : tab,
        search: query !== undefined ? query : searchQuery,
      });
      setContactsList(res.items as ContactRow[]);
      setCurrentTotal(res.totalCount);
      setCurrentPage(page);
      setSelectedIds([]);
    } catch (err) {
      console.error('Failed to load contacts:', err);
      toast.error('Failed to load contacts');
    } finally {
      setIsLoading(false);
    }
  };

  const handleTabSwitch = (newTab: 'all' | 'buyer' | 'seller') => {
    setActiveTab(newTab);
    const params = new URLSearchParams(typeof window !== 'undefined' ? window.location.search : '');
    if (newTab === 'all') {
      params.delete('type');
    } else {
      params.set('type', newTab);
    }
    const queryString = params.toString();
    router.replace(`/contacts${queryString ? `?${queryString}` : ''}`, { scroll: false });
    fetchContacts(newTab, 1, searchQuery);
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    fetchContacts(activeTab, 1, searchQuery);
  };

  const isColVisible = (id: string) => visibleColumns.includes(id);

  // Filter contacts locally across all dimensions
  const filtered = contactsList.filter((c) => {
    // 1. Role Filter
    if (roleFilter !== 'all') {
      if (roleFilter === 'buyer' && c.contactType !== 'buyer' && c.platformRegisteredAs !== 'buyer') return false;
      if (roleFilter === 'seller' && c.contactType !== 'seller' && c.platformRegisteredAs !== 'seller') return false;
      if (roleFilter === 'both' && c.contactType !== 'both' && c.platformRegisteredAs !== 'both') return false;
    }
    // 2. Hourly Slot Filter
    if (slotFilter !== 'all' && !(c.timeSlot || '').toLowerCase().includes(slotFilter.toLowerCase())) {
      return false;
    }
    // 3. Connected Status
    if (connectedFilter !== 'all') {
      const isConn = (c.platformLastConnectedStatus || '').toLowerCase() === 'connected';
      if (connectedFilter === 'connected' && !isConn) return false;
      if (connectedFilter === 'not_connected' && isConn) return false;
    }
    // 4. Registration Status
    if (regFilter !== 'all') {
      const isReg = c.platformRegisteredAs && c.platformRegisteredAs !== 'none';
      if (regFilter === 'registered' && !isReg) return false;
      if (regFilter === 'not_registered' && isReg) return false;
      if (regFilter === 'buyer' && c.platformRegisteredAs !== 'buyer') return false;
      if (regFilter === 'seller' && c.platformRegisteredAs !== 'seller') return false;
      if (regFilter === 'both' && c.platformRegisteredAs !== 'both') return false;
    }
    // 5. Buyer RFQ Status
    if (rfqFilter !== 'all') {
      const hasRfq = c.platformRfqStatus === 'rfq_raised' || (c.platformRfqCount && c.platformRfqCount > 0);
      if (rfqFilter === 'rfq_raised' && !hasRfq) return false;
      if (rfqFilter === 'not_raised' && hasRfq) return false;
    }
    // 6. Seller Quote Status
    if (quoteFilter !== 'all') {
      const hasQuoted = !!c.platformHasQuoted || (c.platformQuoteCount && c.platformQuoteCount > 0);
      if (quoteFilter === 'quoted' && !hasQuoted) return false;
      if (quoteFilter === 'not_quoted' && hasQuoted) return false;
    }
    // 7. Last Response
    if (responseFilter !== 'all') {
      const resp = (c.platformLastResponse || '').toLowerCase();
      if (responseFilter === 'interested' && !resp.includes('interested')) return false;
      if (responseFilter === 'not_interested' && (!resp.includes('not') || !resp.includes('interested'))) return false;
    }
    // 8. Assignee Filter
    if (assigneeFilter !== 'all') {
      if (assigneeFilter === 'unassigned') {
        if (c.ownerId) return false;
      } else if (c.ownerId !== assigneeFilter) {
        return false;
      }
    }
    // Search Query across key fields
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchName = `${c.firstName} ${c.lastName}`.toLowerCase().includes(q);
      const matchComp = (c.companyName || '').toLowerCase().includes(q);
      const matchPhone = c.primaryPhone.includes(q);
      const matchEmail = (c.primaryEmail || '').toLowerCase().includes(q);
      const matchProducts = (c.products || '').toLowerCase().includes(q);
      const matchType = (c.contactType || '').toLowerCase().includes(q);
      const matchAssignee = `${c.ownerFirstName || ''} ${c.ownerLastName || ''}`.toLowerCase().includes(q);
      if (!matchName && !matchComp && !matchPhone && !matchEmail && !matchProducts && !matchType && !matchAssignee) return false;
    }
    return true;
  });

  const toggleSelectAll = () => {
    if (selectedIds.length === filtered.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(filtered.map((c) => c.id));
    }
  };

  const toggleSelectRow = (id: string) => {
    if (selectedIds.includes(id)) {
      setSelectedIds(selectedIds.filter((item) => item !== id));
    } else {
      setSelectedIds([...selectedIds, id]);
    }
  };

  const handleContactAssigned = (contactId: string, newOwnerId?: string | null) => {
    const caller = callers.find((c) => c.id === newOwnerId);
    const [firstName = '', ...rest] = (caller?.name || '').split(' ');
    const lastName = rest.join(' ');
    setContactsList((prev) =>
      prev.map((c) =>
        c.id === contactId
          ? {
              ...c,
              ownerId: newOwnerId || null,
              ownerFirstName: newOwnerId ? firstName : null,
              ownerLastName: newOwnerId ? lastName : null,
            }
          : c
      )
    );
  };

  const handleReassign = (newOwnerId: string) => {
    if (selectedIds.length === 0 || !newOwnerId) return;
    const caller = callers.find((c) => c.id === newOwnerId);
    const [firstName = '', ...rest] = (caller?.name || '').split(' ');
    const lastName = rest.join(' ');
    startTransition(async () => {
      try {
        await reassignContactsAction(selectedIds, newOwnerId, 'Bulk reassignment from contacts grid');
        setContactsList((prev) =>
          prev.map((c) =>
            selectedIds.includes(c.id)
              ? {
                  ...c,
                  ownerId: newOwnerId,
                  ownerFirstName: firstName,
                  ownerLastName: lastName,
                }
              : c
          )
        );
        setSelectedIds([]);
      } catch (err: any) {
        console.error('Failed to reassign contacts:', err);
        alert(err instanceof Error ? err.message : 'Failed to reassign contacts');
      }
    });
  };

  const handleBulkUnassign = () => {
    if (selectedIds.length === 0) return;
    if (!confirm(`Unassign ${selectedIds.length} selected contact(s) from their current owners?`)) return;
    startTransition(async () => {
      try {
        const res = await unassignContactsAction(selectedIds, 'Bulk unassignment from contacts grid');
        if (res.success) {
          setContactsList((prev) =>
            prev.map((c) =>
              selectedIds.includes(c.id)
                ? {
                    ...c,
                    ownerId: null,
                    ownerFirstName: null,
                    ownerLastName: null,
                  }
                : c
            )
          );
          setSelectedIds([]);
        } else {
          alert(res.error || 'Failed to unassign contacts');
        }
      } catch (err: any) {
        console.error('Failed to unassign contacts:', err);
        alert(err instanceof Error ? err.message : 'Failed to unassign contacts');
      }
    });
  };

  const handleBulkDelete = async () => {
    if (selectedIds.length === 0) return;
    const summary = await getContactsActiveActivitySummary(selectedIds);
    const parts: string[] = [];
    if (summary.pendingFollowUps > 0) {
      parts.push(`${summary.pendingFollowUps} pending follow-up${summary.pendingFollowUps > 1 ? 's' : ''}`);
    }
    if (summary.inFlightMessages > 0) {
      parts.push(`${summary.inFlightMessages} in-flight message${summary.inFlightMessages > 1 ? 's' : ''}`);
    }
    const warning = parts.length > 0
      ? `Warning: the selected contacts have ${parts.join(' and ')}. Deleting will not cancel these.\n\n`
      : '';

    if (!confirm(`${warning}Delete ${selectedIds.length} selected contact(s)? This can be recovered by an admin.`)) {
      return;
    }

    startTransition(async () => {
      const res = await deleteContactsAction(selectedIds, 'Bulk delete from contacts grid');
      if (res.success) {
        setContactsList((prev) => prev.filter((c) => !selectedIds.includes(c.id)));
        setSelectedIds([]);
      } else {
        alert(res.error || 'Failed to delete contacts');
      }
    });
  };

  const handleContactDeleted = (contactId: string) => {
    setContactsList((prev) => prev.filter((c) => c.id !== contactId));
    setSelectedIds((prev) => prev.filter((id) => id !== contactId));
    setDrawerContactId((prev) => (prev === contactId ? null : prev));
  };

  // Callback when a telecaller edits a contact's marketplace profile
  const handleContactSaved = (updatedContact: ContactRow) => {
    setContactsList((prev) =>
      prev.map((item) => (item.id === updatedContact.id ? updatedContact : item))
    );
  };

  // Export Filtered Contacts to Complete CSV
  const handleExportCsv = () => {
    const targetContacts = selectedIds.length > 0
      ? filtered.filter((c) => selectedIds.includes(c.id))
      : filtered;

    const csvData = targetContacts.map((c) => {
      const isReg = c.platformRegisteredAs && c.platformRegisteredAs !== 'none';
      const hasRfq = c.platformRfqStatus === 'rfq_raised' || (c.platformRfqCount && c.platformRfqCount > 0);
      const hasQuoted = !!c.platformHasQuoted || (c.platformQuoteCount && c.platformQuoteCount > 0);

      return {
        Name: `${c.firstName} ${c.lastName}`.trim(),
        Title: c.designation || '',
        'Company Name': c.companyName || '',
        MOBILE: c.primaryPhone || '',
        Email: c.primaryEmail || '',
        'Contact Role': c.contactType === 'both' ? 'Buyer & Seller' : c.contactType || 'unknown',
        Assignee: `${c.ownerFirstName || ''} ${c.ownerLastName || ''}`.trim() || 'Unassigned',
        Products: c.products || '',
        City: c.city || '',
        State: c.state || '',
        Industry: c.companyIndustry || '',
        'Last Call Date': c.lastContactedAt ? new Date(c.lastContactedAt).toISOString().slice(0, 10) : '',
        'Follow-up Date': c.followUpDate ? new Date(c.followUpDate).toISOString().slice(0, 10) : '',
        'Time Slot': c.timeSlot || '',
        'Connected/Not': c.platformLastConnectedStatus || (c.lastContactedAt ? 'Connected' : 'Not Connected'),
        'Registration Status':
          c.platformRegisteredAs === 'both'
            ? 'Registered Both'
            : c.platformRegisteredAs === 'buyer'
            ? 'Registered Buyer'
            : c.platformRegisteredAs === 'seller'
            ? 'Registered Seller'
            : 'Not Registered',
        'Buyer RFQ Status': hasRfq ? 'RFQ Raised' : 'Not Raised RFQ',
        'Buyer Total RFQs Raised': c.platformRfqCount || (hasRfq ? 1 : 0),
        'Seller Quoting Status': hasQuoted ? 'Quoted to RFQ' : 'Not Quoted',
        'Seller Total Quotes Submitted': c.platformQuoteCount || (hasQuoted ? 1 : 0),
        Response: c.platformLastResponse || (c.platformInterestLevel === 'hot' ? 'Interested' : 'Not Interested'),
        Remarks: c.platformLastRemarks || '',
      };
    });

    const csvString = Papa.unparse(csvData);
    const blob = new Blob([csvString], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `marketplace_contacts_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="space-y-3">
      {/* Directory Switcher Tab */}
      <div className="flex items-center justify-between p-2 rounded-lg bg-zinc-100 dark:bg-zinc-800/80 border border-zinc-200 dark:border-zinc-700/60">
        <div className="flex items-center gap-2">
          <div className="flex items-center p-0.5 rounded-md bg-zinc-200/70 dark:bg-zinc-900 border border-zinc-300/60 dark:border-zinc-700">
            <button
              type="button"
              className="px-3 py-1.5 rounded text-xs font-medium bg-white dark:bg-zinc-800 text-zinc-900 dark:text-white shadow-xs flex items-center gap-2"
            >
              <Users className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
              <span>Active CRM Contacts</span>
              <span className="px-1.5 py-0.2 rounded bg-zinc-100 dark:bg-zinc-700 text-[10px] text-zinc-600 dark:text-zinc-300 font-mono">
                {totalCount.toLocaleString()}
              </span>
            </button>
            <Link
              href="/directory"
              className="px-3 py-1.5 rounded text-xs font-medium text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white hover:bg-white/60 dark:hover:bg-zinc-800/60 transition-all flex items-center gap-2"
            >
              <Database className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              <span>Master Cold Directory</span>
              <span className="px-1.5 py-0.2 rounded bg-emerald-100 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 text-[10px] font-mono font-medium">
                866k+
              </span>
            </Link>
          </div>
          <span className="text-[11px] text-zinc-500 hidden md:inline">
            Active Registered Contacts & Call Queue in Neon
          </span>
        </div>

        <Link
          href="/directory"
          className="text-xs text-emerald-600 dark:text-emerald-400 hover:text-emerald-700 dark:hover:text-emerald-300 flex items-center gap-1 font-medium"
        >
          <span>Open 8.6L Master Directory</span>
          <ExternalLink className="w-3 h-3" />
        </Link>
      </div>

      {/* Primary Segment Navigation: All Contacts vs Registered Buyers vs Registered Sellers */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 bg-white dark:bg-zinc-900 p-2.5 rounded-lg border border-zinc-200 dark:border-zinc-800 shadow-xs">
        <div className="flex flex-wrap items-center gap-2">
          {/* Tab 1: All Contacts */}
          <button
            type="button"
            onClick={() => handleTabSwitch('all')}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold transition-all border ${
              activeTab === 'all'
                ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900 border-zinc-900 dark:border-zinc-100 shadow-xs'
                : 'bg-zinc-50 dark:bg-zinc-800/60 text-zinc-600 dark:text-zinc-400 border-zinc-200 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            <span>All Registered</span>
            <Badge
              variant="outline"
              className={`font-mono text-[10px] px-1.5 py-0.5 ${
                activeTab === 'all'
                  ? 'bg-zinc-700 text-zinc-100 border-zinc-600 dark:bg-zinc-300 dark:text-zinc-800'
                  : 'bg-zinc-200/70 dark:bg-zinc-700 text-zinc-600 dark:text-zinc-300 border-zinc-300 dark:border-zinc-600'
              }`}
            >
              {(counts?.total ?? totalCount).toLocaleString()}
            </Badge>
          </button>

          {/* Tab 2: Registered Buyers */}
          <button
            type="button"
            onClick={() => handleTabSwitch('buyer')}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold transition-all border ${
              activeTab === 'buyer'
                ? 'bg-sky-50 dark:bg-sky-950/50 text-sky-800 dark:text-sky-300 border-sky-300 dark:border-sky-700 shadow-xs ring-1 ring-sky-400/30'
                : 'bg-zinc-50 dark:bg-zinc-800/60 text-zinc-600 dark:text-zinc-400 border-zinc-200 dark:border-zinc-700 hover:bg-sky-50/50 dark:hover:bg-sky-950/20'
            }`}
          >
            <Briefcase className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
            <span>Registered Buyers</span>
            <Badge
              variant="outline"
              className={`font-mono text-[10px] px-1.5 py-0.5 ${
                activeTab === 'buyer'
                  ? 'bg-sky-200/80 dark:bg-sky-800/60 text-sky-900 dark:text-sky-200 border-sky-300 dark:border-sky-600'
                  : 'bg-sky-100/70 dark:bg-sky-900/40 text-sky-700 dark:text-sky-300 border-sky-200 dark:border-sky-800'
              }`}
            >
              {(counts?.buyers ?? 1814).toLocaleString()}
            </Badge>
          </button>

          {/* Tab 3: Registered Sellers */}
          <button
            type="button"
            onClick={() => handleTabSwitch('seller')}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold transition-all border ${
              activeTab === 'seller'
                ? 'bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 border-amber-300 dark:border-amber-700 shadow-xs ring-1 ring-amber-400/30'
                : 'bg-zinc-50 dark:bg-zinc-800/60 text-zinc-600 dark:text-zinc-400 border-zinc-200 dark:border-zinc-700 hover:bg-amber-50/50 dark:hover:bg-amber-950/20'
            }`}
          >
            <Store className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
            <span>Registered Sellers</span>
            <Badge
              variant="outline"
              className={`font-mono text-[10px] px-1.5 py-0.5 ${
                activeTab === 'seller'
                  ? 'bg-amber-200/80 dark:bg-amber-800/60 text-amber-900 dark:text-amber-200 border-amber-300 dark:border-amber-600'
                  : 'bg-amber-100/70 dark:bg-amber-900/40 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800'
              }`}
            >
              {(counts?.sellers ?? 27259).toLocaleString()}
            </Badge>
          </button>
        </div>

        {/* Quick action buttons */}
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={handleExportCsv}
            className="flex items-center gap-1.5 text-xs h-8"
          >
            <Download className="w-3.5 h-3.5 text-emerald-600" />
            <span>Export CSV</span>
          </Button>

          <Link href="/admin/merge-queue">
            <Button variant="outline" size="sm" className="flex items-center gap-1.5 text-xs h-8">
              <GitMerge className="w-3.5 h-3.5 text-purple-500" />
              <span>Merge Queue</span>
            </Button>
          </Link>

          <Link href="/contacts/import">
            <Button size="sm" className="flex items-center gap-1.5 bg-[#FF4D00] hover:bg-[#E04400] text-white text-xs font-semibold shadow-xs h-8">
              <Upload className="w-3.5 h-3.5" />
              <span>Import Sheet</span>
            </Button>
          </Link>
        </div>
      </div>

      {/* Quick Overview Cards for Registered Contacts */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="p-3 bg-white dark:bg-zinc-900 rounded-lg border border-zinc-200 dark:border-zinc-800 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">Total Registered</span>
            <Users className="w-3.5 h-3.5 text-zinc-400" />
          </div>
          <div className="mt-1 text-lg font-bold text-zinc-900 dark:text-zinc-50 font-mono">
            {(counts?.total ?? totalCount).toLocaleString()}
          </div>
          <div className="text-[10px] text-zinc-400 mt-0.5">Live in PostgreSQL DB</div>
        </div>

        <div className="p-3 bg-white dark:bg-zinc-900 rounded-lg border border-zinc-200 dark:border-zinc-800 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">Registered Buyers</span>
            <Briefcase className="w-3.5 h-3.5 text-sky-500" />
          </div>
          <div className="mt-1 text-lg font-bold text-sky-600 dark:text-sky-400 font-mono">
            {(counts?.buyers ?? 1814).toLocaleString()}
          </div>
          <div className="text-[10px] text-zinc-400 mt-0.5">Procurement buyers</div>
        </div>

        <div className="p-3 bg-white dark:bg-zinc-900 rounded-lg border border-zinc-200 dark:border-zinc-800 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">Registered Sellers</span>
            <Store className="w-3.5 h-3.5 text-amber-500" />
          </div>
          <div className="mt-1 text-lg font-bold text-amber-600 dark:text-amber-400 font-mono">
            {(counts?.sellers ?? 27259).toLocaleString()}
          </div>
          <div className="text-[10px] text-zinc-400 mt-0.5">Govardhan Team queue</div>
        </div>

        <div className="p-3 bg-white dark:bg-zinc-900 rounded-lg border border-zinc-200 dark:border-zinc-800 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">Active View</span>
            <SlidersHorizontal className="w-3.5 h-3.5 text-purple-500" />
          </div>
          <div className="mt-1 text-lg font-bold text-purple-600 dark:text-purple-400 font-mono">
            {activeTab === 'all' ? 'All Contacts' : activeTab === 'buyer' ? 'Buyers' : 'Sellers'}
          </div>
          <div className="text-[10px] text-zinc-400 mt-0.5 font-mono">{currentTotal.toLocaleString()} records</div>
        </div>
      </div>

      {/* Multi-Parameter Telecaller & Cold Calling Filter Bar */}
      <div className="p-3 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 shadow-sm space-y-2.5">
        <form onSubmit={handleSearchSubmit} className="relative w-full flex items-center gap-2">
          <div className="relative flex-1">
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400" />
            <input
              type="text"
              placeholder="Search by name, role (buyer/seller), title, mobile, company, assignee, or products (Press Enter)..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full h-8 pl-8 pr-3 text-xs rounded border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800/60 focus:outline-none focus:ring-1 focus:ring-blue-500"
            />
          </div>
          <Button type="submit" size="sm" variant="secondary" className="h-8 px-3 text-xs gap-1.5">
            {isLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Search className="w-3.5 h-3.5" />}
            <span>Search</span>
          </Button>
          {searchQuery && (
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => {
                setSearchQuery('');
                fetchContacts(activeTab, 1, '');
              }}
              className="h-8 px-2 text-xs text-zinc-500"
            >
              Clear
            </Button>
          )}
        </form>

        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2 text-xs">
          {/* 1. Contact Role Filter */}
          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            className="h-7 px-2 text-xs rounded border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800/60 text-zinc-700 dark:text-zinc-300 font-medium"
          >
            <option value="all">Role: All Leads</option>
            <option value="buyer">Buyers Only</option>
            <option value="seller">Sellers Only</option>
            <option value="both">Both (Buyer & Seller)</option>
          </select>

          {/* 2. Assignee Filter */}
          <select
            value={assigneeFilter}
            onChange={(e) => setAssigneeFilter(e.target.value)}
            className="h-7 px-2 text-xs rounded border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800/60 text-zinc-700 dark:text-zinc-300 font-medium"
          >
            <option value="all">Assignee: All</option>
            <option value="unassigned">Unassigned</option>
            {callers.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>

          {/* 3. Registration Status Filter */}
          <select
            value={regFilter}
            onChange={(e) => setRegFilter(e.target.value)}
            className="h-7 px-2 text-xs rounded border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800/60 text-zinc-700 dark:text-zinc-300"
          >
            <option value="all">Registration: All</option>
            <option value="registered">Registered (Any)</option>
            <option value="buyer">Registered Buyer</option>
            <option value="seller">Registered Seller</option>
            <option value="both">Registered Both</option>
            <option value="not_registered">Not Registered</option>
          </select>

          {/* 4. Buyer RFQ Filter */}
          <select
            value={rfqFilter}
            onChange={(e) => setRfqFilter(e.target.value)}
            className="h-7 px-2 text-xs rounded border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800/60 text-zinc-700 dark:text-zinc-300"
          >
            <option value="all">Buyer RFQ: All</option>
            <option value="rfq_raised">RFQ Raised Only</option>
            <option value="not_raised">Not Raised RFQ</option>
          </select>

          {/* 5. Seller Quoting Filter */}
          <select
            value={quoteFilter}
            onChange={(e) => setQuoteFilter(e.target.value)}
            className="h-7 px-2 text-xs rounded border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800/60 text-zinc-700 dark:text-zinc-300"
          >
            <option value="all">Seller Quotes: All</option>
            <option value="quoted">Quoted to RFQ</option>
            <option value="not_quoted">No Quotes Yet</option>
          </select>

          {/* 6. Hourly Slot Filter */}
          <select
            value={slotFilter}
            onChange={(e) => setSlotFilter(e.target.value)}
            className="h-7 px-2 text-xs rounded border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800/60 text-zinc-700 dark:text-zinc-300"
          >
            <option value="all">All Hourly Slots</option>
            {CANONICAL_HOURLY_SLOTS.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>

          {/* 7. Connected / Not Filter */}
          <select
            value={connectedFilter}
            onChange={(e) => setConnectedFilter(e.target.value)}
            className="h-7 px-2 text-xs rounded border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800/60 text-zinc-700 dark:text-zinc-300"
          >
            <option value="all">Connected: All</option>
            <option value="connected">Connected</option>
            <option value="not_connected">Not Connected (Retry)</option>
          </select>

          {/* 8. Response Filter */}
          <select
            value={responseFilter}
            onChange={(e) => setResponseFilter(e.target.value)}
            className="h-7 px-2 text-xs rounded border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800/60 text-zinc-700 dark:text-zinc-300"
          >
            <option value="all">Response: All</option>
            <option value="interested">Interested Only</option>
            <option value="not_interested">Not Interested</option>
          </select>
        </div>
      </div>

      {/* Bulk Action Bar (when rows are selected) */}
      {selectedIds.length > 0 && (
        <div className="px-3.5 py-2 rounded-lg bg-[#003882]/10 dark:bg-[#003882]/25 border border-[#003882]/30 flex items-center justify-between text-xs text-[#003882] dark:text-[#00D2FF]">
          <div className="flex items-center gap-2">
            <span className="font-bold text-[#FF4D00]">{selectedIds.length}</span> contacts selected
          </div>

          <div className="flex items-center gap-2">
            {hasPermission(currentUserRole, 'assign_contacts') && (
              <>
                <div className="flex items-center gap-1.5">
                  <span className="text-[11px] text-zinc-500">Reassign To:</span>
                  <select
                    onChange={(e) => handleReassign(e.target.value)}
                    className="h-7 px-2 text-xs rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100"
                    defaultValue=""
                  >
                    <option value="" disabled>Select Caller</option>
                    {callers.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>

                <Button variant="outline" size="sm" onClick={handleBulkUnassign} className="h-7 text-xs">
                  Unassign
                </Button>
              </>
            )}

            <Button variant="outline" size="sm" onClick={handleExportCsv} className="h-7 text-xs flex items-center gap-1">
              <Download className="w-3 h-3" />
              Export Selected
            </Button>

            {hasPermission(currentUserRole, 'delete_contacts') && (
              <Button
                variant="outline"
                size="sm"
                onClick={handleBulkDelete}
                className="h-7 text-xs flex items-center gap-1 border-red-300 dark:border-red-800 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40"
              >
                <Trash2 className="w-3 h-3" />
                Delete Selected
              </Button>
            )}
          </div>
        </div>
      )}

      {/* Grid Toolbar: Stats & Gear Column Filter */}
      <div className="flex items-center justify-between gap-2">
        <div className="text-xs text-zinc-500 font-medium">
          Showing <span className="font-bold text-zinc-800 dark:text-zinc-200">{filtered.length}</span> of {totalCount} contacts
        </div>
        <div className="flex items-center gap-2">
          <ColumnFilter
            columns={CONTACT_COLUMNS}
            visibleColumns={visibleColumns}
            onChange={setVisibleColumns}
            storageKey="comms_contacts_grid_columns"
          />
        </div>
      </div>

      {/* DATA GRID TABLE */}
      <div className="rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-zinc-200 dark:border-zinc-800 bg-zinc-50/75 dark:bg-zinc-900/60 text-zinc-500 uppercase tracking-wider font-semibold">
                <th className="py-2.5 px-3 w-8">
                  <button onClick={toggleSelectAll} className="flex items-center">
                    {selectedIds.length > 0 && selectedIds.length === filtered.length ? (
                      <CheckSquare className="w-4 h-4 text-blue-600" />
                    ) : (
                      <Square className="w-4 h-4 text-zinc-400" />
                    )}
                  </button>
                </th>
                {isColVisible('name') && <th className="py-2.5 px-3">Name & Title</th>}
                {isColVisible('contactType') && <th className="py-2.5 px-3 whitespace-nowrap">Role / Type</th>}
                {isColVisible('company') && <th className="py-2.5 px-3">Company & Industry</th>}
                {isColVisible('phone') && <th className="py-2.5 px-3">MOBILE & Location</th>}
                {isColVisible('assignee') && <th className="py-2.5 px-3 whitespace-nowrap">Assignee</th>}
                {isColVisible('products') && <th className="py-2.5 px-3">Products</th>}
                {isColVisible('lastCall') && <th className="py-2.5 px-3 whitespace-nowrap">Last Call Date</th>}
                {isColVisible('followUp') && <th className="py-2.5 px-3 whitespace-nowrap">Follow-up Date</th>}
                {isColVisible('slot') && <th className="py-2.5 px-3 whitespace-nowrap">Time Slot</th>}
                {isColVisible('connected') && <th className="py-2.5 px-3 whitespace-nowrap">Connected?</th>}
                {isColVisible('registration') && <th className="py-2.5 px-3 whitespace-nowrap">Registration</th>}
                {isColVisible('rfq') && <th className="py-2.5 px-3 whitespace-nowrap">Buyer RFQs</th>}
                {isColVisible('quotes') && <th className="py-2.5 px-3 whitespace-nowrap">Seller Quotes</th>}
                {isColVisible('response') && <th className="py-2.5 px-3 whitespace-nowrap">Response</th>}
                {isColVisible('remarks') && <th className="py-2.5 px-3">Remarks</th>}
                {isColVisible('view360') && <th className="py-2.5 px-3 text-right whitespace-nowrap">Actions</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800/60 font-sans">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={1 + visibleColumns.length} className="py-12 text-center text-zinc-400 text-xs">
                    No contacts found matching the active search or telecaller filters.
                  </td>
                </tr>
              ) : (
                filtered.map((c) => {
                  const isSelected = selectedIds.includes(c.id);
                  const isReg = c.platformRegisteredAs && c.platformRegisteredAs !== 'none';
                  const hasRfq = c.platformRfqStatus === 'rfq_raised' || (c.platformRfqCount && c.platformRfqCount > 0);
                  const hasQuoted = !!c.platformHasQuoted || (c.platformQuoteCount && c.platformQuoteCount > 0);
                  const isConn = (c.platformLastConnectedStatus || '').toLowerCase() === 'connected';

                  return (
                    <tr
                      key={c.id}
                      className={`hover:bg-zinc-50 dark:hover:bg-zinc-800/40 transition-colors ${
                        isSelected ? 'bg-blue-50/40 dark:bg-blue-950/20' : ''
                      }`}
                    >
                      <td className="py-3 px-3">
                        <button onClick={() => toggleSelectRow(c.id)} className="flex items-center">
                          {isSelected ? (
                            <CheckSquare className="w-4 h-4 text-blue-600" />
                          ) : (
                            <Square className="w-4 h-4 text-zinc-400" />
                          )}
                        </button>
                      </td>

                      {/* 1. Name & Title */}
                      {isColVisible('name') && (
                        <td className="py-3 px-3">
                          <div className="flex flex-col max-w-[150px]">
                            <button
                              type="button"
                              onClick={() => setDrawerContactId(c.id)}
                              className="font-semibold text-left text-zinc-900 dark:text-zinc-100 hover:text-blue-600 dark:hover:text-blue-400 transition-colors truncate"
                              title={`${c.firstName} ${c.lastName}`}
                            >
                              {c.firstName} {c.lastName}
                            </button>
                            <span className="text-[11px] text-zinc-500 truncate" title={c.designation || 'Key Decision Maker'}>
                              {c.designation || 'Key Decision Maker'}
                            </span>
                          </div>
                        </td>
                      )}

                      {/* 2. Role / Type (Buyer, Seller, Both) - Editable by Telecaller */}
                      {isColVisible('contactType') && (
                        <td className="py-3 px-3 whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => setEditingContact(c)}
                            className="inline-flex items-center gap-1 group cursor-pointer"
                            title="Click to edit contact classification (Buyer/Seller/Both)"
                          >
                            <Badge
                              variant={
                                c.contactType === 'buyer'
                                  ? 'blue'
                                  : c.contactType === 'seller'
                                  ? 'purple'
                                  : c.contactType === 'both'
                                  ? 'success'
                                  : 'outline'
                              }
                              className="capitalize flex items-center gap-1 font-medium transition-all group-hover:ring-1 group-hover:ring-blue-400"
                            >
                              {c.contactType === 'buyer' && <ShoppingBag className="w-2.5 h-2.5 text-blue-600" />}
                              {c.contactType === 'seller' && <Store className="w-2.5 h-2.5 text-purple-600" />}
                              {c.contactType === 'both' && <Layers className="w-2.5 h-2.5 text-emerald-600" />}
                              <span>
                                {c.contactType === 'both'
                                  ? 'Buyer & Seller'
                                  : c.contactType === 'buyer'
                                  ? 'Buyer'
                                  : c.contactType === 'seller'
                                  ? 'Seller'
                                  : 'Unknown'}
                              </span>
                              <Edit3 className="w-2.5 h-2.5 opacity-0 group-hover:opacity-100 transition-opacity ml-0.5" />
                            </Badge>
                          </button>
                        </td>
                      )}

                      {/* 3. Company Name & Industry */}
                      {isColVisible('company') && (
                        <td className="py-3 px-3">
                          <div className="flex flex-col max-w-[140px]">
                            <span className="font-medium text-zinc-800 dark:text-zinc-200 truncate" title={c.companyName || 'Independent'}>
                              {c.companyName || <span className="text-zinc-400 italic">Independent</span>}
                            </span>
                            <span className="text-[10px] text-zinc-400 truncate" title={c.companyIndustry || 'Manufacturing'}>
                              {c.companyIndustry || 'Manufacturing'}
                            </span>
                          </div>
                        </td>
                      )}

                      {/* 4. MOBILE & Location */}
                      {isColVisible('phone') && (
                        <td className="py-3 px-3">
                          <div className="flex flex-col max-w-[130px]">
                            <span className="font-mono text-zinc-800 dark:text-zinc-200 font-semibold truncate" title={c.primaryPhone}>
                              {c.primaryPhone}
                            </span>
                            <span className="text-[10px] text-zinc-400 truncate" title={[c.city, c.state].filter(Boolean).join(', ') || 'India'}>
                              {[c.city, c.state].filter(Boolean).join(', ') || 'India'}
                            </span>
                          </div>
                        </td>
                      )}

                      {/* 5. Assignee */}
                      {isColVisible('assignee') && (
                        <td className="py-3 px-3 whitespace-nowrap">
                          {c.ownerFirstName || c.ownerLastName ? (
                            <div className="flex items-center gap-1.5 text-zinc-700 dark:text-zinc-300">
                              <span className="w-5 h-5 rounded-full bg-blue-100 dark:bg-blue-900/60 text-blue-700 dark:text-blue-300 text-[10px] font-bold flex items-center justify-center shrink-0">
                                {(c.ownerFirstName?.[0] || c.ownerLastName?.[0] || 'U').toUpperCase()}
                              </span>
                              <span
                                className="truncate max-w-[110px] font-medium"
                                title={`${c.ownerFirstName || ''} ${c.ownerLastName || ''}`.trim()}
                              >
                                {`${c.ownerFirstName || ''} ${c.ownerLastName || ''}`.trim()}
                              </span>
                            </div>
                          ) : (
                            <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium bg-zinc-100 dark:bg-zinc-800 text-zinc-400">
                              Unassigned
                            </span>
                          )}
                        </td>
                      )}

                      {/* 6. Products */}
                      {isColVisible('products') && (
                        <td className="py-3 px-3">
                          <div className="max-w-[130px] truncate text-zinc-700 dark:text-zinc-300 font-medium" title={c.products || '-'}>
                            {c.products || <span className="text-zinc-400 italic">-</span>}
                          </div>
                        </td>
                      )}

                      {/* 6. Last Call Date */}
                      {isColVisible('lastCall') && (
                        <td className="py-3 px-3 whitespace-nowrap">
                          <span className="text-[11px] text-zinc-700 dark:text-zinc-300 font-mono">
                            {c.lastContactedAt ? formatDate(c.lastContactedAt) : <span className="text-zinc-400">—</span>}
                          </span>
                        </td>
                      )}

                      {/* 7. Follow-up Date */}
                      {isColVisible('followUp') && (
                        <td className="py-3 px-3 whitespace-nowrap">
                          {c.followUpDate ? (
                            <span className="text-[11px] text-purple-700 dark:text-purple-300 font-semibold bg-purple-50 dark:bg-purple-950/40 px-2 py-0.5 rounded border border-purple-200 dark:border-purple-800/60 font-mono">
                              {formatDate(c.followUpDate)}
                            </span>
                          ) : (
                            <span className="text-zinc-400 text-[11px]">—</span>
                          )}
                        </td>
                      )}

                      {/* 8. Time Slot */}
                      {isColVisible('slot') && (
                        <td className="py-3 px-3 whitespace-nowrap">
                          <span className="font-mono text-[11px] text-zinc-600 dark:text-zinc-400 bg-zinc-100 dark:bg-zinc-800 px-1.5 py-0.5 rounded">
                            {c.timeSlot || '10:00 AM - 11:00 AM'}
                          </span>
                        </td>
                      )}

                      {/* 9. Connected/Not */}
                      {isColVisible('connected') && (
                        <td className="py-3 px-3 whitespace-nowrap">
                          <Badge variant={isConn ? 'success' : 'outline'}>
                            {c.platformLastConnectedStatus || (c.lastContactedAt ? 'Connected' : 'Not Connected')}
                          </Badge>
                        </td>
                      )}

                      {/* 10. Registration Status - Editable by Telecaller */}
                      {isColVisible('registration') && (
                        <td className="py-3 px-3 whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => setEditingContact(c)}
                            className="inline-flex items-center gap-1 group cursor-pointer"
                            title="Click to edit registration status"
                          >
                            <Badge
                              variant={
                                c.platformRegisteredAs === 'both'
                                  ? 'success'
                                  : c.platformRegisteredAs === 'buyer'
                                  ? 'blue'
                                  : c.platformRegisteredAs === 'seller'
                                  ? 'purple'
                                  : 'secondary'
                              }
                              className="capitalize flex items-center gap-1 transition-all group-hover:ring-1 group-hover:ring-blue-400"
                            >
                              {c.platformRegisteredAs === 'both'
                                ? 'Reg: Both'
                                : c.platformRegisteredAs === 'buyer'
                                ? 'Reg: Buyer'
                                : c.platformRegisteredAs === 'seller'
                                ? 'Reg: Seller'
                                : 'Not Registered'}
                              <Edit3 className="w-2.5 h-2.5 opacity-0 group-hover:opacity-100 transition-opacity ml-0.5" />
                            </Badge>
                          </button>
                        </td>
                      )}

                      {/* 11. Buyer RFQ Status & Count - Editable by Telecaller */}
                      {isColVisible('rfq') && (
                        <td className="py-3 px-3 whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => setEditingContact(c)}
                            className="inline-flex items-center gap-1.5 group cursor-pointer"
                            title="Click to edit Buyer RFQ status & count"
                          >
                            <Badge
                              variant={hasRfq ? 'blue' : 'outline'}
                              className="flex items-center gap-1 transition-all group-hover:ring-1 group-hover:ring-blue-400"
                            >
                              {hasRfq ? 'RFQ Raised' : 'Not Raised'}
                              <Edit3 className="w-2.5 h-2.5 opacity-0 group-hover:opacity-100 transition-opacity ml-0.5" />
                            </Badge>
                            {hasRfq && (
                              <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-blue-300 font-bold">
                                {c.platformRfqCount || 1}
                              </span>
                            )}
                          </button>
                        </td>
                      )}

                      {/* 12. Seller Quoting Status & Count - Editable by Telecaller */}
                      {isColVisible('quotes') && (
                        <td className="py-3 px-3 whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => setEditingContact(c)}
                            className="inline-flex items-center gap-1.5 group cursor-pointer"
                            title="Click to edit Seller Quote status & count"
                          >
                            <Badge
                              variant={hasQuoted ? 'purple' : 'outline'}
                              className="flex items-center gap-1 transition-all group-hover:ring-1 group-hover:ring-purple-400"
                            >
                              {hasQuoted ? 'Quoted to RFQ' : 'Not Quoted'}
                              <Edit3 className="w-2.5 h-2.5 opacity-0 group-hover:opacity-100 transition-opacity ml-0.5" />
                            </Badge>
                            {hasQuoted && (
                              <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-purple-100 dark:bg-purple-950 text-purple-700 dark:text-purple-300 font-bold">
                                {c.platformQuoteCount || 1}
                              </span>
                            )}
                          </button>
                        </td>
                      )}

                      {/* 13. Response */}
                      {isColVisible('response') && (
                        <td className="py-3 px-3 whitespace-nowrap">
                          <Badge
                            variant={
                              (c.platformLastResponse || '').toLowerCase().includes('not')
                                ? 'secondary'
                                : 'purple'
                            }
                          >
                            {c.platformLastResponse || (c.platformInterestLevel === 'hot' ? 'Interested' : 'Not Interested')}
                          </Badge>
                        </td>
                      )}

                      {/* 14. Remarks */}
                      {isColVisible('remarks') && (
                        <td className="py-3 px-3">
                          <div className="max-w-[140px] truncate text-zinc-600 dark:text-zinc-400 text-[11px]" title={c.platformLastRemarks || ''}>
                            {c.platformLastRemarks || <span className="text-zinc-400 italic">None</span>}
                          </div>
                        </td>
                      )}

                      {/* 15. Actions: Quick Edit & 360 View */}
                      {isColVisible('view360') && (
                        <td className="py-3 px-3 text-right whitespace-nowrap">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => setEditingContact(c)}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-zinc-200 dark:border-zinc-700 text-[11px] font-medium text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 hover:border-blue-300 dark:hover:border-blue-700 transition-colors"
                              title="Edit Buyer / Seller / RFQ Intel"
                            >
                              <Edit3 className="w-3 h-3 text-blue-600" />
                              <span>Edit Intel</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setDrawerContactId(c.id)}
                              className="inline-flex items-center gap-1 text-[11px] font-medium text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
                              title="Open Prospect 360 Drawer"
                            >
                              <span>360</span>
                              <ExternalLink className="w-3 h-3" />
                            </button>
                            <ContactActionsMenu
                              contactId={c.id}
                              contactName={`${c.firstName} ${c.lastName}`.trim()}
                              ownerId={c.ownerId}
                              callers={callers}
                              currentUserRole={currentUserRole}
                              onAssigned={(newOwnerId) => handleContactAssigned(c.id, newOwnerId)}
                              onDeleted={handleContactDeleted}
                            />
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Pagination Controls Bar */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3 p-3 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 shadow-xs">
        <div className="text-xs text-zinc-500 font-medium">
          Showing <span className="font-semibold text-zinc-900 dark:text-zinc-100 font-mono">{currentTotal === 0 ? 0 : (currentPage - 1) * 50 + 1}</span> to{' '}
          <span className="font-semibold text-zinc-900 dark:text-zinc-100 font-mono">{Math.min(currentPage * 50, currentTotal)}</span> of{' '}
          <span className="font-semibold text-zinc-900 dark:text-zinc-100 font-mono">{currentTotal.toLocaleString()}</span> {activeTab === 'buyer' ? 'registered buyers' : activeTab === 'seller' ? 'registered sellers' : 'contacts'}
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => fetchContacts(activeTab, currentPage - 1)}
            disabled={currentPage <= 1 || isLoading}
            className="h-8 px-2.5 text-xs gap-1"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
            <span>Previous</span>
          </Button>

          <div className="text-xs font-mono px-2.5 py-1 bg-zinc-100 dark:bg-zinc-800 rounded border border-zinc-200 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300 font-medium">
            Page {currentPage} of {totalPages}
          </div>

          <Button
            variant="outline"
            size="sm"
            onClick={() => fetchContacts(activeTab, currentPage + 1)}
            disabled={currentPage >= totalPages || isLoading}
            className="h-8 px-2.5 text-xs gap-1"
          >
            <span>Next</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </Button>

          <Button
            variant="ghost"
            size="sm"
            onClick={() => fetchContacts(activeTab, currentPage)}
            disabled={isLoading}
            className="h-8 w-8 p-0 text-zinc-500"
            title="Refresh current page"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
          </Button>
        </div>
      </div>

      {/* Slide-over Contact 360 Drawer */}
      <Contact360Drawer
        contactId={drawerContactId}
        onClose={() => setDrawerContactId(null)}
        currentUserRole={currentUserRole}
        callers={callers}
        onContactAssigned={handleContactAssigned}
        onContactDeleted={handleContactDeleted}
      />

      {/* Telecaller Quick-Edit Marketplace Intel Modal */}
      {editingContact && (
        <MarketplaceIntelEditModal
          contact={editingContact}
          onClose={() => setEditingContact(null)}
          onSaved={handleContactSaved}
        />
      )}
    </div>
  );
}

// -------------------------------------------------------------------------
// Telecaller Marketplace Intelligence Quick-Edit Modal Component
// -------------------------------------------------------------------------
interface MarketplaceIntelEditModalProps {
  contact: ContactRow | null;
  onClose: () => void;
  onSaved: (updated: ContactRow) => void;
}

function MarketplaceIntelEditModal({ contact, onClose, onSaved }: MarketplaceIntelEditModalProps) {
  const [contactType, setContactType] = useState<'buyer' | 'seller' | 'both' | 'unknown'>(
    (contact?.contactType as 'buyer' | 'seller' | 'both' | 'unknown') || 'unknown'
  );
  const [registeredAs, setRegisteredAs] = useState<'none' | 'buyer' | 'seller' | 'both'>(
    (contact?.platformRegisteredAs as 'none' | 'buyer' | 'seller' | 'both') || 'none'
  );
  const [hasRaisedRfq, setHasRaisedRfq] = useState<boolean>(
    Boolean(contact?.platformHasRfq || (contact?.platformRfqCount ? contact.platformRfqCount > 0 : false))
  );
  const [rfqCount, setRfqCount] = useState<number>(contact?.platformRfqCount || (contact?.platformHasRfq ? 1 : 0));
  const [hasQuoted, setHasQuoted] = useState<boolean>(
    Boolean(contact?.platformHasQuoted || (contact?.platformQuoteCount ? contact.platformQuoteCount > 0 : false))
  );
  const [quoteCount, setQuoteCount] = useState<number>(contact?.platformQuoteCount || (contact?.platformHasQuoted ? 1 : 0));
  const [remarks, setRemarks] = useState<string>(contact?.platformLastRemarks || '');
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Keyboard shortcut: Escape to close
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  if (!contact) return null;

  const handleSave = async () => {
    setIsSaving(true);
    setError(null);
    try {
      const finalRfqCount = hasRaisedRfq ? (rfqCount > 0 ? rfqCount : 1) : 0;
      const finalQuoteCount = hasQuoted ? (quoteCount > 0 ? quoteCount : 1) : 0;

      await updateContactMarketplaceIntelAction({
        contactId: contact.id,
        contactType,
        registeredAs,
        hasRaisedRfq,
        rfqCount: finalRfqCount,
        hasQuoted,
        quoteCount: finalQuoteCount,
        remarks: remarks.trim() || undefined,
      });

      const updated: ContactRow = {
        ...contact,
        contactType,
        platformRegisteredAs: registeredAs,
        platformHasRfq: hasRaisedRfq,
        platformRfqStatus: hasRaisedRfq ? 'rfq_raised' : 'not_raised_rfq',
        platformRfqCount: finalRfqCount,
        platformHasQuoted: hasQuoted,
        platformQuoteCount: finalQuoteCount,
        platformLastRemarks: remarks.trim() || contact.platformLastRemarks,
      };

      onSaved(updated);
      onClose();
    } catch (err: any) {
      console.error('Failed to save marketplace intel:', err);
      setError(err?.message || 'Failed to save changes. Please try again.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs animate-in fade-in duration-150">
      <div
        className="w-full max-w-lg bg-white dark:bg-zinc-900 rounded-xl shadow-2xl border border-zinc-200 dark:border-zinc-800 overflow-hidden animate-in zoom-in-95 duration-150 flex flex-col max-h-[90vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="p-4 border-b border-zinc-200 dark:border-zinc-800 bg-zinc-50/80 dark:bg-zinc-900/80 flex items-start justify-between">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-bold text-zinc-900 dark:text-zinc-100 flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-blue-600" />
                Telecaller Intel: Marketplace Role & RFQ Tracking
              </h2>
            </div>
            <p className="text-xs text-zinc-500 mt-0.5">
              <strong className="text-zinc-800 dark:text-zinc-200">{contact.firstName} {contact.lastName}</strong>
              {' '}&bull; {contact.primaryPhone} &bull; {contact.companyName || 'Independent'}
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-md text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-4 space-y-4 overflow-y-auto text-xs">
          {error && (
            <div className="p-2.5 rounded bg-red-50 text-red-700 border border-red-200 text-xs">
              {error}
            </div>
          )}

          {/* 1. Contact Role Classification */}
          <div className="space-y-1.5">
            <label className="text-[11px] font-bold text-zinc-700 dark:text-zinc-300 uppercase tracking-wider block">
              1. Prospect Classification (Role)
            </label>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => setContactType('buyer')}
                className={`p-2.5 rounded-lg border text-left flex flex-col justify-between transition-all ${
                  contactType === 'buyer'
                    ? 'border-blue-600 bg-blue-50/70 dark:bg-blue-950/40 text-blue-900 dark:text-blue-200 shadow-xs'
                    : 'border-zinc-200 dark:border-zinc-700 hover:border-zinc-300 dark:hover:border-zinc-600 text-zinc-700 dark:text-zinc-300'
                }`}
              >
                <div className="flex items-center justify-between mb-1">
                  <span className="font-bold flex items-center gap-1 text-xs">
                    <ShoppingBag className="w-3.5 h-3.5 text-blue-600" />
                    Buyer
                  </span>
                  {contactType === 'buyer' && <Check className="w-3.5 h-3.5 text-blue-600" />}
                </div>
                <span className="text-[10px] text-zinc-500 dark:text-zinc-400">
                  Procures & raises RFQs
                </span>
              </button>

              <button
                type="button"
                onClick={() => setContactType('seller')}
                className={`p-2.5 rounded-lg border text-left flex flex-col justify-between transition-all ${
                  contactType === 'seller'
                    ? 'border-purple-600 bg-purple-50/70 dark:bg-purple-950/40 text-purple-900 dark:text-purple-200 shadow-xs'
                    : 'border-zinc-200 dark:border-zinc-700 hover:border-zinc-300 dark:hover:border-zinc-600 text-zinc-700 dark:text-zinc-300'
                }`}
              >
                <div className="flex items-center justify-between mb-1">
                  <span className="font-bold flex items-center gap-1 text-xs">
                    <Store className="w-3.5 h-3.5 text-purple-600" />
                    Seller
                  </span>
                  {contactType === 'seller' && <Check className="w-3.5 h-3.5 text-purple-600" />}
                </div>
                <span className="text-[10px] text-zinc-500 dark:text-zinc-400">
                  Supplies & quotes to RFQs
                </span>
              </button>

              <button
                type="button"
                onClick={() => setContactType('both')}
                className={`p-2.5 rounded-lg border text-left flex flex-col justify-between transition-all ${
                  contactType === 'both'
                    ? 'border-emerald-600 bg-emerald-50/70 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-200 shadow-xs'
                    : 'border-zinc-200 dark:border-zinc-700 hover:border-zinc-300 dark:hover:border-zinc-600 text-zinc-700 dark:text-zinc-300'
                }`}
              >
                <div className="flex items-center justify-between mb-1">
                  <span className="font-bold flex items-center gap-1 text-xs">
                    <Layers className="w-3.5 h-3.5 text-emerald-600" />
                    Both
                  </span>
                  {contactType === 'both' && <Check className="w-3.5 h-3.5 text-emerald-600" />}
                </div>
                <span className="text-[10px] text-zinc-500 dark:text-zinc-400">
                  Dual: Buys and sells
                </span>
              </button>
            </div>
          </div>

          {/* 2. Platform Registration Status */}
          <div className="space-y-1.5">
            <label className="text-[11px] font-bold text-zinc-700 dark:text-zinc-300 uppercase tracking-wider block">
              2. Platform Registration Status
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
              {[
                { id: 'none', label: 'Not Registered' },
                { id: 'buyer', label: 'Reg: Buyer' },
                { id: 'seller', label: 'Reg: Seller' },
                { id: 'both', label: 'Reg: Both' },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setRegisteredAs(opt.id as any)}
                  className={`py-1.5 px-2 rounded text-xs font-medium border text-center transition-colors ${
                    registeredAs === opt.id
                      ? 'border-blue-600 bg-blue-600 text-white font-semibold'
                      : 'border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* 3. Buyer RFQ Activity */}
          <div className="p-3 rounded-lg border border-blue-200 dark:border-blue-900/50 bg-blue-50/40 dark:bg-blue-950/20 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-blue-900 dark:text-blue-200 flex items-center gap-1.5">
                <ShoppingBag className="w-3.5 h-3.5 text-blue-600" />
                Buyer Activity: RFQ Raising
              </span>
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={hasRaisedRfq}
                  onChange={(e) => {
                    const checked = e.target.checked;
                    setHasRaisedRfq(checked);
                    if (checked && rfqCount === 0) setRfqCount(1);
                  }}
                  className="rounded border-zinc-300 text-blue-600 focus:ring-blue-500 w-4 h-4"
                />
                <span className="text-xs font-medium text-blue-900 dark:text-blue-200">
                  Has Raised RFQ
                </span>
              </label>
            </div>

            {hasRaisedRfq && (
              <div className="flex items-center justify-between pt-1 border-t border-blue-200/60 dark:border-blue-900/40">
                <span className="text-xs text-blue-800 dark:text-blue-300">
                  Total RFQs Raised by Buyer:
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setRfqCount(Math.max(1, rfqCount - 1))}
                    className="w-6 h-6 rounded border border-blue-300 dark:border-blue-700 bg-white dark:bg-zinc-800 flex items-center justify-center font-bold text-zinc-700 dark:text-zinc-200 hover:bg-blue-50"
                  >
                    -
                  </button>
                  <input
                    type="number"
                    min={1}
                    value={rfqCount}
                    onChange={(e) => setRfqCount(Math.max(1, parseInt(e.target.value) || 1))}
                    className="w-14 h-7 text-center font-mono font-bold rounded border border-blue-300 dark:border-blue-700 bg-white dark:bg-zinc-800 text-xs text-zinc-900 dark:text-zinc-100"
                  />
                  <button
                    type="button"
                    onClick={() => setRfqCount(rfqCount + 1)}
                    className="w-6 h-6 rounded border border-blue-300 dark:border-blue-700 bg-white dark:bg-zinc-800 flex items-center justify-center font-bold text-zinc-700 dark:text-zinc-200 hover:bg-blue-50"
                  >
                    +
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* 4. Seller Quoting Activity */}
          <div className="p-3 rounded-lg border border-purple-200 dark:border-purple-900/50 bg-purple-50/40 dark:bg-purple-950/20 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-purple-900 dark:text-purple-200 flex items-center gap-1.5">
                <Store className="w-3.5 h-3.5 text-purple-600" />
                Seller Activity: Quoting to RFQs
              </span>
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={hasQuoted}
                  onChange={(e) => {
                    const checked = e.target.checked;
                    setHasQuoted(checked);
                    if (checked && quoteCount === 0) setQuoteCount(1);
                  }}
                  className="rounded border-zinc-300 text-purple-600 focus:ring-purple-500 w-4 h-4"
                />
                <span className="text-xs font-medium text-purple-900 dark:text-purple-200">
                  Has Quoted to RFQs
                </span>
              </label>
            </div>

            {hasQuoted && (
              <div className="flex items-center justify-between pt-1 border-t border-purple-200/60 dark:border-purple-900/40">
                <span className="text-xs text-purple-800 dark:text-purple-300">
                  Total Quotes Submitted by Seller:
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setQuoteCount(Math.max(1, quoteCount - 1))}
                    className="w-6 h-6 rounded border border-purple-300 dark:border-purple-700 bg-white dark:bg-zinc-800 flex items-center justify-center font-bold text-zinc-700 dark:text-zinc-200 hover:bg-purple-50"
                  >
                    -
                  </button>
                  <input
                    type="number"
                    min={1}
                    value={quoteCount}
                    onChange={(e) => setQuoteCount(Math.max(1, parseInt(e.target.value) || 1))}
                    className="w-14 h-7 text-center font-mono font-bold rounded border border-purple-300 dark:border-purple-700 bg-white dark:bg-zinc-800 text-xs text-zinc-900 dark:text-zinc-100"
                  />
                  <button
                    type="button"
                    onClick={() => setQuoteCount(quoteCount + 1)}
                    className="w-6 h-6 rounded border border-purple-300 dark:border-purple-700 bg-white dark:bg-zinc-800 flex items-center justify-center font-bold text-zinc-700 dark:text-zinc-200 hover:bg-purple-50"
                  >
                    +
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* 5. Telecaller Remarks */}
          <div className="space-y-1">
            <label className="text-[11px] font-bold text-zinc-700 dark:text-zinc-300 uppercase tracking-wider block">
              Telecaller Call Remarks
            </label>
            <textarea
              rows={2}
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              placeholder="e.g. Registered as seller for stainless steel pipes. Quoted on 2 active tenders..."
              className="w-full p-2 text-xs rounded border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 resize-none focus:outline-none focus:ring-1 focus:ring-blue-500"
            />
          </div>
        </div>

        {/* Modal Footer */}
        <div className="p-3 border-t border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900/80 flex items-center justify-between">
          <span className="text-[11px] text-zinc-500">
            Updates will reflect immediately in grid & 360 view
          </span>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onClose}
              className="h-8 text-xs"
              disabled={isSaving}
            >
              Cancel
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={handleSave}
              disabled={isSaving}
              className="h-8 bg-[#FF4D00] hover:bg-[#E04400] text-white text-xs font-semibold shadow-sm flex items-center gap-1.5"
            >
              {isSaving ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  Saving...
                </>
              ) : (
                <>
                  <Check className="w-3.5 h-3.5" />
                  Save Telecaller Intel
                </>
              )}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
