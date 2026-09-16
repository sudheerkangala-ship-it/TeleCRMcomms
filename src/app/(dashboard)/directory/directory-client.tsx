'use client';

import { useState, useTransition } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Search,
  Database,
  Users,
  Send,
  Building2,
  Phone,
  Mail,
  MapPin,
  Globe,
  CheckCircle2,
  Clock,
  ArrowRight,
  RefreshCw,
  Loader2,
  Sparkles,
  AlertCircle,
  ArrowRightLeft,
  Briefcase,
  Store,
  UserCheck,
  ExternalLink,
} from 'lucide-react';
import {
  getColdVendorsAction,
  getColdBuyersAction,
  shiftColdLeadAction,
  bulkShiftColdLeadsAction,
  dispatchColdLeadsAction,
  ColdDirectoryStats,
  ColdBuyerItem,
} from '@/app/actions/cold-directory-actions';
import { CANONICAL_INDIAN_STATES } from '@/lib/ingest/normalizer';
import { toast } from 'sonner';

interface ColdVendorItem {
  id: string;
  companyName: string;
  phone: string;
  primaryEmail: string | null;
  alternateEmail: string | null;
  website: string | null;
  pincode: string | null;
  city: string | null;
  state: string | null;
  category: string | null;
  status: string;
  dispatchedAt: string | null;
  createdAt: string;
}

interface DirectoryClientProps {
  initialVendorItems: ColdVendorItem[];
  vendorTotalCount: number;
  vendorStats: ColdDirectoryStats;
  initialBuyerItems: ColdBuyerItem[];
  buyerTotalCount: number;
  buyerStats: ColdDirectoryStats;
  initialError?: string;
}

export function DirectoryClient({
  initialVendorItems = [],
  vendorTotalCount = 0,
  vendorStats,
  initialBuyerItems = [],
  buyerTotalCount = 0,
  buyerStats,
  initialError,
}: DirectoryClientProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  // Active Directory Tab: 'vendors' (sellers) vs 'buyers'
  const [activeTab, setActiveTab] = useState<'vendors' | 'buyers'>('vendors');

  // Vendor State
  const [vendorItems, setVendorItems] = useState<ColdVendorItem[]>(initialVendorItems);
  const [vCount, setVCount] = useState<number>(vendorTotalCount);
  const [vPage, setVPage] = useState<number>(1);
  const [vTotalPages, setVTotalPages] = useState<number>(Math.ceil(vendorTotalCount / 50) || 1);

  // Buyer State
  const [buyerItems, setBuyerItems] = useState<ColdBuyerItem[]>(initialBuyerItems);
  const [bCount, setBCount] = useState<number>(buyerTotalCount);
  const [bPage, setBPage] = useState<number>(1);
  const [bTotalPages, setBTotalPages] = useState<number>(Math.ceil(buyerTotalCount / 50) || 1);

  // Filters State
  const [search, setSearch] = useState('');
  const [selectedState, setSelectedState] = useState('all');
  const [selectedCategory, setSelectedCategory] = useState('all'); // category for vendors, industry for buyers
  const [selectedStatus, setSelectedStatus] = useState('all');
  const [errorMessage, setErrorMessage] = useState<string | null>(initialError || null);

  // Multi-Select State
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  // Dispatch & Shift Modals
  const [isDispatchModalOpen, setIsDispatchModalOpen] = useState(false);
  const [targetRole, setTargetRole] = useState<'buyer' | 'seller' | 'both'>('seller');
  const [dispatchBatchSize, setDispatchBatchSize] = useState(500);
  const [isDispatching, setIsDispatching] = useState(false);
  const [isShifting, setIsShifting] = useState(false);

  // Active Current Items & Counts
  const currentItems = activeTab === 'vendors' ? vendorItems : buyerItems;
  const currentCount = activeTab === 'vendors' ? vCount : bCount;
  const currentPage = activeTab === 'vendors' ? vPage : bPage;
  const currentTotalPages = activeTab === 'vendors' ? vTotalPages : bTotalPages;
  const currentStats = activeTab === 'vendors' ? vendorStats : buyerStats;

  // Fetch with current filters
  const fetchData = (
    tab = activeTab,
    newPage = currentPage,
    newSearch = search,
    newState = selectedState,
    newCat = selectedCategory,
    newStat = selectedStatus
  ) => {
    startTransition(async () => {
      if (tab === 'vendors') {
        const res = await getColdVendorsAction({
          page: newPage,
          limit: 50,
          search: newSearch,
          state: newState,
          category: newCat,
          status: newStat,
        });
        if (res.error) {
          setErrorMessage(res.error);
          toast.error(res.error);
          return;
        }
        setErrorMessage(null);
        setVendorItems(res.items || []);
        setVCount(res.totalCount || 0);
        setVPage(res.page || 1);
        setVTotalPages(res.totalPages || 1);
      } else {
        const res = await getColdBuyersAction({
          page: newPage,
          limit: 50,
          search: newSearch,
          state: newState,
          industry: newCat,
          status: newStat,
        });
        if (res.error) {
          setErrorMessage(res.error);
          toast.error(res.error);
          return;
        }
        setErrorMessage(null);
        setBuyerItems(res.items || []);
        setBCount(res.totalCount || 0);
        setBPage(res.page || 1);
        setBTotalPages(res.totalPages || 1);
      }
      setSelectedIds(new Set());
    });
  };

  const handleTabSwitch = (newTab: 'vendors' | 'buyers') => {
    setActiveTab(newTab);
    setSelectedIds(new Set());
    setSearch('');
    setSelectedState('all');
    setSelectedCategory('all');
    setSelectedStatus('all');
    setTargetRole(newTab === 'buyers' ? 'buyer' : 'seller');
    fetchData(newTab, 1, '', 'all', 'all', 'all');
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    fetchData(activeTab, 1, search, selectedState, selectedCategory, selectedStatus);
  };

  const handleStateChange = (st: string) => {
    setSelectedState(st);
    fetchData(activeTab, 1, search, st, selectedCategory, selectedStatus);
  };

  const handleCategoryChange = (cat: string) => {
    setSelectedCategory(cat);
    fetchData(activeTab, 1, search, selectedState, cat, selectedStatus);
  };

  const handleStatusChange = (stat: string) => {
    setSelectedStatus(stat);
    fetchData(activeTab, 1, search, selectedState, selectedCategory, stat);
  };

  const toggleSelectAll = () => {
    if (selectedIds.size === currentItems.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(currentItems.map((i) => i.id)));
    }
  };

  const toggleSelect = (id: string) => {
    const next = new Set(selectedIds);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setSelectedIds(next);
  };

  // Shift single record between Buyer & Vendor
  const handleShiftSingle = async (id: string) => {
    setIsShifting(true);
    const sourceType = activeTab === 'vendors' ? 'vendor' : 'buyer';
    const targetLabel = activeTab === 'vendors' ? 'Buyers' : 'Sellers';

    try {
      const res = await shiftColdLeadAction({ id, sourceType });
      if (!res.success) {
        toast.error(res.error || 'Failed to shift record.');
        return;
      }
      toast.success(res.message || `Record successfully moved to ${targetLabel} Directory.`);
      fetchData();
      router.refresh();
    } catch {
      toast.error('Network error while shifting record.');
    } finally {
      setIsShifting(false);
    }
  };

  // Bulk Shift
  const handleBulkShift = async () => {
    if (selectedIds.size === 0) return;
    setIsShifting(true);
    const sourceType = activeTab === 'vendors' ? 'vendor' : 'buyer';

    try {
      const res = await bulkShiftColdLeadsAction({
        ids: Array.from(selectedIds),
        sourceType,
      });
      if (!res.success) {
        toast.error(res.error || 'Failed to shift records.');
        return;
      }
      toast.success(res.message);
      setSelectedIds(new Set());
      fetchData();
      router.refresh();
    } catch {
      toast.error('Network error during bulk shift.');
    } finally {
      setIsShifting(false);
    }
  };

  // Open Dispatch Modal
  const openDispatchModal = (ids?: string[]) => {
    if (ids && ids.length > 0) {
      setSelectedIds(new Set(ids));
    }
    setTargetRole(activeTab === 'buyers' ? 'buyer' : 'seller');
    setIsDispatchModalOpen(true);
  };

  // Dispatch leads to Neon Hot CRM
  const handleDispatch = async () => {
    setIsDispatching(true);
    const sourceType = activeTab === 'vendors' ? 'vendor' : 'buyer';
    const ids = selectedIds.size > 0 ? Array.from(selectedIds) : undefined;

    try {
      const res = await dispatchColdLeadsAction({
        leadIds: ids,
        sourceType,
        targetRole,
        limit: ids ? undefined : dispatchBatchSize,
        state: selectedState,
        category: activeTab === 'vendors' ? selectedCategory : undefined,
        industry: activeTab === 'buyers' ? selectedCategory : undefined,
      });

      if (!res.success) {
        toast.error(res.error || 'Dispatch failed.');
        return;
      }

      toast.success(res.message || `Successfully registered ${res.dispatchedCount} leads to Govardhan Team!`);
      setIsDispatchModalOpen(false);
      setSelectedIds(new Set());
      fetchData();
      router.refresh();
    } catch {
      toast.error('Dispatch failed due to network error.');
    } finally {
      setIsDispatching(false);
    }
  };

  return (
    <div className="w-full space-y-4">
      {/* Top Banner & Global Directory Switcher */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 p-2.5 rounded-lg bg-zinc-100 dark:bg-zinc-800/80 border border-zinc-200 dark:border-zinc-700/60">
        <div className="flex items-center gap-2">
          {/* Dual Database Mode Pills */}
          <div className="flex items-center p-0.5 rounded-md bg-zinc-200/70 dark:bg-zinc-900 border border-zinc-300/60 dark:border-zinc-700">
            <Link
              href="/contacts"
              className="px-3 py-1.5 rounded text-xs font-medium text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white hover:bg-white/60 dark:hover:bg-zinc-800/60 transition-all flex items-center gap-2"
            >
              <Users className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
              <span>Active CRM Contacts</span>
              <span className="px-1.5 py-0.2 rounded bg-zinc-100 dark:bg-zinc-700 text-[10px] text-zinc-600 dark:text-zinc-300 font-mono">
                29.1k
              </span>
            </Link>
            <div className="px-3 py-1.5 rounded text-xs font-medium bg-white dark:bg-zinc-800 text-zinc-900 dark:text-white shadow-xs flex items-center gap-2">
              <Database className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              <span>Master Cold Directory</span>
              <span className="px-1.5 py-0.2 rounded bg-emerald-100 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 text-[10px] font-mono font-medium">
                {(vendorTotalCount + buyerTotalCount).toLocaleString()}
              </span>
            </div>
          </div>
          <span className="text-[11px] text-zinc-500 hidden lg:inline">
            Supabase Free Tier Archive • Cold-to-Cold Shifting Enabled
          </span>
        </div>

        <Link
          href="/contacts"
          className="text-xs text-sky-600 dark:text-sky-400 hover:text-sky-700 dark:hover:text-sky-300 flex items-center gap-1 font-medium ml-auto sm:ml-0"
        >
          <span>Open Active CRM</span>
          <ExternalLink className="w-3 h-3" />
        </Link>
      </div>

      {/* Directory Tab Selector (Vendors vs Buyers) */}
      <div className="flex items-center justify-between border-b border-zinc-200 dark:border-zinc-800 pb-3">
        <div className="flex items-center gap-2">
          {/* Tab 1: Sellers / Vendors */}
          <button
            type="button"
            onClick={() => handleTabSwitch('vendors')}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition-all border ${
              activeTab === 'vendors'
                ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 border-emerald-300 dark:border-emerald-700 shadow-xs'
                : 'bg-white dark:bg-zinc-900 text-zinc-600 dark:text-zinc-400 border-zinc-200 dark:border-zinc-800 hover:bg-zinc-50 dark:hover:bg-zinc-800/60'
            }`}
          >
            <Store className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            <span>Sellers / Vendors Directory</span>
            <Badge
              variant="outline"
              className={`font-mono text-[10px] px-1.5 py-0.5 ${
                activeTab === 'vendors'
                  ? 'bg-emerald-200/60 dark:bg-emerald-800/50 text-emerald-900 dark:text-emerald-200 border-emerald-300 dark:border-emerald-700'
                  : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-500 border-zinc-200 dark:border-zinc-700'
              }`}
            >
              {vCount.toLocaleString()}
            </Badge>
          </button>

          {/* Tab 2: Buyers */}
          <button
            type="button"
            onClick={() => handleTabSwitch('buyers')}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition-all border ${
              activeTab === 'buyers'
                ? 'bg-sky-50 dark:bg-sky-950/40 text-sky-800 dark:text-sky-300 border-sky-300 dark:border-sky-700 shadow-xs'
                : 'bg-white dark:bg-zinc-900 text-zinc-600 dark:text-zinc-400 border-zinc-200 dark:border-zinc-800 hover:bg-zinc-50 dark:hover:bg-zinc-800/60'
            }`}
          >
            <Briefcase className="w-4 h-4 text-sky-600 dark:text-sky-400" />
            <span>Buyers Directory</span>
            <Badge
              variant="outline"
              className={`font-mono text-[10px] px-1.5 py-0.5 ${
                activeTab === 'buyers'
                  ? 'bg-sky-200/60 dark:bg-sky-800/50 text-sky-900 dark:text-sky-200 border-sky-300 dark:border-sky-700'
                  : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-500 border-zinc-200 dark:border-zinc-700'
              }`}
            >
              {bCount.toLocaleString()}
            </Badge>
          </button>
        </div>

        {/* Global Dispatch Button */}
        <Button
          size="sm"
          onClick={() => openDispatchModal()}
          className="gap-1.5 text-xs bg-emerald-600 hover:bg-emerald-500 text-white shadow-xs font-medium"
        >
          <Send className="w-3.5 h-3.5" />
          <span>Register & Dispatch to CRM</span>
        </Button>
      </div>

      {/* Directory Stats Overview */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="p-3 bg-white dark:bg-zinc-900 rounded-lg border border-zinc-200 dark:border-zinc-800 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">Total {activeTab === 'vendors' ? 'Vendors' : 'Buyers'}</span>
            <Database className="w-3.5 h-3.5 text-zinc-400" />
          </div>
          <div className="mt-1 text-lg font-bold text-zinc-900 dark:text-zinc-50 font-mono">
            {currentCount.toLocaleString()}
          </div>
          <div className="text-[10px] text-zinc-400 mt-0.5">In Supabase cold storage</div>
        </div>

        <div className="p-3 bg-white dark:bg-zinc-900 rounded-lg border border-zinc-200 dark:border-zinc-800 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">Pending Action</span>
            <Clock className="w-3.5 h-3.5 text-amber-500" />
          </div>
          <div className="mt-1 text-lg font-bold text-amber-600 dark:text-amber-400 font-mono">
            {(currentStats.pendingCount || 0).toLocaleString()}
          </div>
          <div className="text-[10px] text-zinc-400 mt-0.5">Ready for calling queue</div>
        </div>

        <div className="p-3 bg-white dark:bg-zinc-900 rounded-lg border border-zinc-200 dark:border-zinc-800 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">Dispatched to CRM</span>
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
          </div>
          <div className="mt-1 text-lg font-bold text-emerald-600 dark:text-emerald-400 font-mono">
            {(currentStats.dispatchedCount || 0).toLocaleString()}
          </div>
          <div className="text-[10px] text-zinc-400 mt-0.5">Govardhan Team queue</div>
        </div>

        <div className="p-3 bg-white dark:bg-zinc-900 rounded-lg border border-zinc-200 dark:border-zinc-800 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">Shifted Records</span>
            <ArrowRightLeft className="w-3.5 h-3.5 text-purple-500" />
          </div>
          <div className="mt-1 text-lg font-bold text-purple-600 dark:text-purple-400 font-mono">
            {(currentStats.shiftedCount || 0).toLocaleString()}
          </div>
          <div className="text-[10px] text-zinc-400 mt-0.5">Moved to {activeTab === 'vendors' ? 'Buyers' : 'Sellers'}</div>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="p-3 bg-white dark:bg-zinc-900 rounded-lg border border-zinc-200 dark:border-zinc-800 shadow-xs flex flex-col md:flex-row items-center gap-3">
        {/* Search Input */}
        <form onSubmit={handleSearchSubmit} className="flex-1 w-full relative">
          <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400" />
          <input
            type="text"
            placeholder={
              activeTab === 'vendors'
                ? 'Search company name, phone, city, or email...'
                : 'Search company, contact person, job title, phone, or email...'
            }
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-3 py-1.5 text-xs bg-zinc-50 dark:bg-zinc-800/60 border border-zinc-200 dark:border-zinc-700 rounded-md text-zinc-900 dark:text-zinc-100 placeholder-zinc-400 focus:outline-hidden focus:ring-1 focus:ring-emerald-500"
          />
        </form>

        <div className="flex items-center gap-2 w-full md:w-auto flex-wrap">
          {/* State Filter */}
          <select
            value={selectedState}
            onChange={(e) => handleStateChange(e.target.value)}
            className="px-2.5 py-1.5 text-xs bg-zinc-50 dark:bg-zinc-800/60 border border-zinc-200 dark:border-zinc-700 rounded-md text-zinc-900 dark:text-zinc-100 focus:outline-hidden"
          >
            <option value="all">All States ({CANONICAL_INDIAN_STATES.length})</option>
            {CANONICAL_INDIAN_STATES.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>

          {/* Category / Industry Filter */}
          <select
            value={selectedCategory}
            onChange={(e) => handleCategoryChange(e.target.value)}
            className="px-2.5 py-1.5 text-xs bg-zinc-50 dark:bg-zinc-800/60 border border-zinc-200 dark:border-zinc-700 rounded-md text-zinc-900 dark:text-zinc-100 focus:outline-hidden max-w-[170px] truncate"
          >
            <option value="all">{activeTab === 'vendors' ? 'All Categories' : 'All Industries'}</option>
            {currentStats.topCategories.map((c) => (
              <option key={c.category} value={c.category}>
                {c.category} ({c.count.toLocaleString()})
              </option>
            ))}
          </select>

          {/* Status Filter */}
          <select
            value={selectedStatus}
            onChange={(e) => handleStatusChange(e.target.value)}
            className="px-2.5 py-1.5 text-xs bg-zinc-50 dark:bg-zinc-800/60 border border-zinc-200 dark:border-zinc-700 rounded-md text-zinc-900 dark:text-zinc-100 focus:outline-hidden"
          >
            <option value="all">Status: All (Excl. Shifted)</option>
            <option value="pending">Status: Pending</option>
            <option value="dispatched">Status: Dispatched</option>
            <option value="shifted">Status: Shifted</option>
          </select>

          {/* Refresh Button */}
          <Button
            variant="outline"
            size="sm"
            onClick={() => fetchData()}
            disabled={isPending}
            className="h-8 px-2.5 border-zinc-200 dark:border-zinc-700 text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white shrink-0"
            title="Refresh Directory"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isPending ? 'animate-spin' : ''}`} />
          </Button>
        </div>
      </div>

      {/* Floating Action Strip for Selected Items */}
      {selectedIds.size > 0 && (
        <div className="p-2.5 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 rounded-lg flex items-center justify-between animate-in fade-in duration-200 shadow-xs">
          <div className="text-xs text-emerald-800 dark:text-emerald-300 font-medium flex items-center gap-1.5">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
            <span>{selectedIds.size.toLocaleString()} {activeTab === 'vendors' ? 'vendors' : 'buyers'} selected</span>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={handleBulkShift}
              disabled={isShifting}
              className="border-purple-300 dark:border-purple-800 text-purple-700 dark:text-purple-300 hover:bg-purple-50 dark:hover:bg-purple-950/30 text-xs h-7 gap-1.5"
            >
              {isShifting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ArrowRightLeft className="w-3.5 h-3.5 text-purple-600" />}
              Shift to {activeTab === 'vendors' ? 'Buyers' : 'Sellers'}
            </Button>
            <Button
              size="sm"
              onClick={() => openDispatchModal()}
              disabled={isDispatching}
              className="bg-emerald-600 hover:bg-emerald-500 text-white text-xs h-7 gap-1.5 shadow-xs"
            >
              {isDispatching ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
              Dispatch Selected to CRM
            </Button>
          </div>
        </div>
      )}

      {/* Data Table */}
      <div className="rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="border-b border-zinc-200 dark:border-zinc-800 bg-zinc-50/75 dark:bg-zinc-900/60 text-zinc-500 uppercase tracking-wider font-semibold text-[10px]">
              <tr>
                <th className="p-3 w-10 text-center">
                  <input
                    type="checkbox"
                    checked={currentItems.length > 0 && selectedIds.size === currentItems.length}
                    onChange={toggleSelectAll}
                    className="rounded border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-emerald-600 focus:ring-emerald-500"
                  />
                </th>
                {activeTab === 'vendors' ? (
                  <>
                    <th className="p-3">Company & Category</th>
                    <th className="p-3">Mobile & Email</th>
                    <th className="p-3">Location</th>
                    <th className="p-3">Website</th>
                    <th className="p-3">Status</th>
                    <th className="p-3 text-right">Actions</th>
                  </>
                ) : (
                  <>
                    <th className="p-3">Contact Person & Designation</th>
                    <th className="p-3">Company & Industry</th>
                    <th className="p-3">Phone & Email</th>
                    <th className="p-3">Location</th>
                    <th className="p-3">Status</th>
                    <th className="p-3 text-right">Actions</th>
                  </>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800 text-zinc-700 dark:text-zinc-300">
              {currentItems.length === 0 ? (
                <tr>
                  <td colSpan={7} className="p-12 text-center text-zinc-500">
                    {isPending ? (
                      <div className="flex items-center justify-center gap-2">
                        <Loader2 className="w-4 h-4 animate-spin text-emerald-600" />
                        <span>Searching directory...</span>
                      </div>
                    ) : errorMessage ? (
                      <div className="flex flex-col items-center justify-center gap-2 text-red-500 py-4">
                        <AlertCircle className="w-6 h-6 text-red-500" />
                        <span className="text-xs">{errorMessage}</span>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => fetchData()}
                          className="mt-2 text-xs border-zinc-200 dark:border-zinc-700"
                        >
                          Retry Query
                        </Button>
                      </div>
                    ) : (
                      `No matching records found in ${activeTab === 'vendors' ? 'Vendors' : 'Buyers'} directory.`
                    )}
                  </td>
                </tr>
              ) : activeTab === 'vendors' ? (
                // VENDORS ROWS
                (currentItems as ColdVendorItem[]).map((item) => (
                  <tr
                    key={item.id}
                    className={`hover:bg-zinc-50/80 dark:hover:bg-zinc-800/40 transition-colors ${
                      selectedIds.has(item.id) ? 'bg-emerald-50/60 dark:bg-emerald-950/20' : ''
                    }`}
                  >
                    <td className="p-3 text-center">
                      <input
                        type="checkbox"
                        checked={selectedIds.has(item.id)}
                        onChange={() => toggleSelect(item.id)}
                        className="rounded border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-emerald-600 focus:ring-emerald-500"
                      />
                    </td>
                    <td className="p-3">
                      <div className="font-medium text-zinc-900 dark:text-zinc-100 flex items-center gap-2">
                        <Building2 className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                        <span className="truncate max-w-[220px]" title={item.companyName}>
                          {item.companyName}
                        </span>
                      </div>
                      {item.category && (
                        <div className="mt-1">
                          <span className="inline-block px-1.5 py-0.5 rounded text-[10px] bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400 border border-zinc-200 dark:border-zinc-700 font-mono">
                            {item.category}
                          </span>
                        </div>
                      )}
                    </td>

                    <td className="p-3">
                      <div className="flex items-center gap-1.5 font-mono text-zinc-900 dark:text-zinc-100">
                        <Phone className="w-3 h-3 text-emerald-600 dark:text-emerald-400 shrink-0" />
                        <a href={`tel:${item.phone}`} className="hover:underline">
                          {item.phone}
                        </a>
                      </div>
                      {item.primaryEmail && (
                        <div className="flex items-center gap-1.5 text-[11px] text-zinc-500 dark:text-zinc-400 mt-1">
                          <Mail className="w-3 h-3 text-zinc-400 shrink-0" />
                          <span className="truncate max-w-[180px]" title={item.primaryEmail}>
                            {item.primaryEmail}
                          </span>
                        </div>
                      )}
                    </td>

                    <td className="p-3">
                      <div className="flex items-center gap-1.5 text-zinc-700 dark:text-zinc-300">
                        <MapPin className="w-3 h-3 text-amber-500 shrink-0" />
                        <span>{item.city || '—'}, {item.state || 'India'}</span>
                      </div>
                      {item.pincode && (
                        <span className="text-[10px] text-zinc-400 font-mono ml-4">
                          PIN: {item.pincode}
                        </span>
                      )}
                    </td>

                    <td className="p-3">
                      {item.website ? (
                        <a
                          href={item.website.startsWith('http') ? item.website : `https://${item.website}`}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-[11px] text-sky-600 dark:text-sky-400 hover:underline max-w-[140px] truncate"
                        >
                          <Globe className="w-3 h-3" />
                          Visit
                        </a>
                      ) : (
                        <span className="text-zinc-400">—</span>
                      )}
                    </td>

                    <td className="p-3">
                      {item.status === 'pending' ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-400 border border-amber-200 dark:border-amber-800/60">
                          <Clock className="w-2.5 h-2.5" />
                          Pending
                        </span>
                      ) : item.status === 'dispatched' ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium bg-sky-50 text-sky-700 dark:bg-sky-950/40 dark:text-sky-400 border border-sky-200 dark:border-sky-800/60">
                          <CheckCircle2 className="w-2.5 h-2.5" />
                          In CRM
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium bg-purple-50 text-purple-700 dark:bg-purple-950/40 dark:text-purple-400 border border-purple-200 dark:border-purple-800/60">
                          <ArrowRightLeft className="w-2.5 h-2.5" />
                          Shifted
                        </span>
                      )}
                    </td>

                    <td className="p-3 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleShiftSingle(item.id)}
                          disabled={isShifting}
                          className="h-6 text-[11px] px-2 text-purple-600 dark:text-purple-400 hover:text-purple-700 hover:bg-purple-50 dark:hover:bg-purple-950/30"
                          title="Shift to Buyers Directory"
                        >
                          <ArrowRightLeft className="w-3 h-3 mr-1" />
                          To Buyer
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => openDispatchModal([item.id])}
                          disabled={isDispatching}
                          className="h-6 text-[11px] px-2 text-emerald-600 dark:text-emerald-400 hover:text-emerald-700 hover:bg-emerald-50 dark:hover:bg-emerald-950/30 font-medium"
                        >
                          Dispatch
                          <ArrowRight className="w-3 h-3 ml-1" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                // BUYERS ROWS
                (currentItems as ColdBuyerItem[]).map((item) => (
                  <tr
                    key={item.id}
                    className={`hover:bg-zinc-50/80 dark:hover:bg-zinc-800/40 transition-colors ${
                      selectedIds.has(item.id) ? 'bg-sky-50/60 dark:bg-sky-950/20' : ''
                    }`}
                  >
                    <td className="p-3 text-center">
                      <input
                        type="checkbox"
                        checked={selectedIds.has(item.id)}
                        onChange={() => toggleSelect(item.id)}
                        className="rounded border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-sky-600 focus:ring-sky-500"
                      />
                    </td>

                    <td className="p-3">
                      <div className="font-medium text-zinc-900 dark:text-zinc-100 flex items-center gap-1.5">
                        <UserCheck className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400 shrink-0" />
                        <span className="truncate max-w-[200px]" title={item.contactName || 'Primary Contact'}>
                          {item.contactName || 'Primary Contact'}
                        </span>
                      </div>
                      {item.jobTitle && (
                        <div className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate max-w-[220px] mt-0.5" title={item.jobTitle}>
                          {item.jobTitle}
                        </div>
                      )}
                    </td>

                    <td className="p-3">
                      <div className="font-medium text-zinc-900 dark:text-zinc-100 flex items-center gap-1.5">
                        <Building2 className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                        <span className="truncate max-w-[220px]" title={item.companyName}>
                          {item.companyName}
                        </span>
                      </div>
                      {item.industry && (
                        <div className="mt-1">
                          <span className="inline-block px-1.5 py-0.5 rounded text-[10px] bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400 border border-zinc-200 dark:border-zinc-700 font-mono">
                            {item.industry}
                          </span>
                        </div>
                      )}
                    </td>

                    <td className="p-3">
                      {(item.phone || item.mobile) && (
                        <div className="flex items-center gap-1.5 font-mono text-zinc-900 dark:text-zinc-100">
                          <Phone className="w-3 h-3 text-sky-600 dark:text-sky-400 shrink-0" />
                          <a href={`tel:${item.phone || item.mobile}`} className="hover:underline">
                            {item.phone || item.mobile}
                          </a>
                        </div>
                      )}
                      {item.email && (
                        <div className="flex items-center gap-1.5 text-[11px] text-zinc-500 dark:text-zinc-400 mt-1">
                          <Mail className="w-3 h-3 text-zinc-400 shrink-0" />
                          <span className="truncate max-w-[180px]" title={item.email}>
                            {item.email}
                          </span>
                        </div>
                      )}
                    </td>

                    <td className="p-3">
                      <div className="flex items-center gap-1.5 text-zinc-700 dark:text-zinc-300">
                        <MapPin className="w-3 h-3 text-amber-500 shrink-0" />
                        <span>{item.city || '—'}, {item.state || 'India'}</span>
                      </div>
                    </td>

                    <td className="p-3">
                      {item.status === 'pending' ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-400 border border-amber-200 dark:border-amber-800/60">
                          <Clock className="w-2.5 h-2.5" />
                          Pending
                        </span>
                      ) : item.status === 'dispatched' ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium bg-sky-50 text-sky-700 dark:bg-sky-950/40 dark:text-sky-400 border border-sky-200 dark:border-sky-800/60">
                          <CheckCircle2 className="w-2.5 h-2.5" />
                          In CRM
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium bg-purple-50 text-purple-700 dark:bg-purple-950/40 dark:text-purple-400 border border-purple-200 dark:border-purple-800/60">
                          <ArrowRightLeft className="w-2.5 h-2.5" />
                          Shifted
                        </span>
                      )}
                    </td>

                    <td className="p-3 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleShiftSingle(item.id)}
                          disabled={isShifting}
                          className="h-6 text-[11px] px-2 text-purple-600 dark:text-purple-400 hover:text-purple-700 hover:bg-purple-50 dark:hover:bg-purple-950/30"
                          title="Shift to Sellers Directory"
                        >
                          <ArrowRightLeft className="w-3 h-3 mr-1" />
                          To Seller
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => openDispatchModal([item.id])}
                          disabled={isDispatching}
                          className="h-6 text-[11px] px-2 text-emerald-600 dark:text-emerald-400 hover:text-emerald-700 hover:bg-emerald-50 dark:hover:bg-emerald-950/30 font-medium"
                        >
                          Dispatch
                          <ArrowRight className="w-3 h-3 ml-1" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Bar */}
        <div className="p-3 bg-zinc-50/75 dark:bg-zinc-900/60 border-t border-zinc-200 dark:border-zinc-800 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-zinc-500 dark:text-zinc-400">
          <div>
            Showing <span className="font-medium text-zinc-900 dark:text-zinc-100">{currentItems.length}</span> of{' '}
            <span className="font-medium text-zinc-900 dark:text-zinc-100">{currentCount.toLocaleString()}</span> records
            {currentTotalPages > 1 && ` (Page ${currentPage} of ${currentTotalPages.toLocaleString()})`}
          </div>

          <div className="flex items-center gap-1.5">
            <Button
              variant="outline"
              size="sm"
              onClick={() => fetchData(activeTab, currentPage - 1)}
              disabled={currentPage <= 1 || isPending}
              className="h-7 text-xs border-zinc-200 dark:border-zinc-700"
            >
              Previous
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => fetchData(activeTab, currentPage + 1)}
              disabled={currentPage >= currentTotalPages || isPending}
              className="h-7 text-xs border-zinc-200 dark:border-zinc-700"
            >
              Next
            </Button>
          </div>
        </div>
      </div>

      {/* DISPATCH TO CRM MODAL */}
      {isDispatchModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4 animate-in fade-in duration-150">
          <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl shadow-xl max-w-md w-full p-5 space-y-4">
            <div>
              <h3 className="text-base font-bold text-zinc-900 dark:text-zinc-100 flex items-center gap-2">
                <Send className="w-4 h-4 text-emerald-600" />
                Register & Dispatch Leads to CRM
              </h3>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
                Source: <strong className="text-zinc-800 dark:text-zinc-200">{activeTab === 'vendors' ? 'Unregistered Sellers' : 'Unregistered Buyers'}</strong>.
                Dispatched contacts will be imported into the active CRM with today&apos;s registration date.
              </p>
            </div>

            {/* Target Role Selector */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-zinc-800 dark:text-zinc-200">
                Register Contact In CRM As:
              </label>
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => setTargetRole('buyer')}
                  className={`p-2.5 rounded-lg border text-xs font-medium flex flex-col items-center gap-1 transition-all ${
                    targetRole === 'buyer'
                      ? 'bg-sky-50 dark:bg-sky-950/40 text-sky-800 dark:text-sky-300 border-sky-400 dark:border-sky-600'
                      : 'bg-zinc-50 dark:bg-zinc-800/40 text-zinc-600 dark:text-zinc-400 border-zinc-200 dark:border-zinc-700'
                  }`}
                >
                  <Briefcase className="w-4 h-4" />
                  <span>Buyer</span>
                </button>

                <button
                  type="button"
                  onClick={() => setTargetRole('seller')}
                  className={`p-2.5 rounded-lg border text-xs font-medium flex flex-col items-center gap-1 transition-all ${
                    targetRole === 'seller'
                      ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 border-emerald-400 dark:border-emerald-600'
                      : 'bg-zinc-50 dark:bg-zinc-800/40 text-zinc-600 dark:text-zinc-400 border-zinc-200 dark:border-zinc-700'
                  }`}
                >
                  <Store className="w-4 h-4" />
                  <span>Seller</span>
                </button>

                <button
                  type="button"
                  onClick={() => setTargetRole('both')}
                  className={`p-2.5 rounded-lg border text-xs font-medium flex flex-col items-center gap-1 transition-all ${
                    targetRole === 'both'
                      ? 'bg-purple-50 dark:bg-purple-950/40 text-purple-800 dark:text-purple-300 border-purple-400 dark:border-purple-600'
                      : 'bg-zinc-50 dark:bg-zinc-800/40 text-zinc-600 dark:text-zinc-400 border-zinc-200 dark:border-zinc-700'
                  }`}
                >
                  <Sparkles className="w-4 h-4" />
                  <span>Both (B & S)</span>
                </button>
              </div>
              <p className="text-[11px] text-zinc-500">
                If the lead is already registered in CRM with another role, they will be automatically upgraded to <strong>Both</strong>.
              </p>
            </div>

            {/* Team Assignment */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-zinc-800 dark:text-zinc-200">
                Assigned Sales Team:
              </label>
              <div className="p-2.5 rounded-lg bg-zinc-50 dark:bg-zinc-800/60 border border-zinc-200 dark:border-zinc-700 text-xs flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Users className="w-4 h-4 text-emerald-600" />
                  <span className="font-semibold text-zinc-900 dark:text-zinc-100">Govardhan Team</span>
                </div>
                <span className="text-[10px] px-2 py-0.5 bg-emerald-100 dark:bg-emerald-900/40 text-emerald-800 dark:text-emerald-300 rounded font-medium">
                  Default Team Owner
                </span>
              </div>
            </div>

            {/* Quantity to Dispatch */}
            {selectedIds.size > 0 ? (
              <div className="p-2.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-800 dark:text-emerald-300">
                Dispatching <strong>{selectedIds.size.toLocaleString()} selected records</strong>.
              </div>
            ) : (
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-zinc-800 dark:text-zinc-200">
                  Batch Dispatch Quantity:
                </label>
                <div className="grid grid-cols-4 gap-2">
                  {[100, 250, 500, 1000].map((size) => (
                    <button
                      key={size}
                      type="button"
                      onClick={() => setDispatchBatchSize(size)}
                      className={`py-1.5 text-xs font-medium rounded border transition-all ${
                        dispatchBatchSize === size
                          ? 'bg-emerald-600 text-white border-emerald-600'
                          : 'bg-zinc-50 dark:bg-zinc-800/40 text-zinc-700 dark:text-zinc-300 border-zinc-200 dark:border-zinc-700'
                      }`}
                    >
                      {size}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Modal Actions */}
            <div className="flex items-center justify-end gap-2 pt-2 border-t border-zinc-200 dark:border-zinc-800">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setIsDispatchModalOpen(false)}
                disabled={isDispatching}
                className="text-xs"
              >
                Cancel
              </Button>
              <Button
                size="sm"
                onClick={handleDispatch}
                disabled={isDispatching}
                className="text-xs bg-emerald-600 hover:bg-emerald-500 text-white gap-1.5"
              >
                {isDispatching ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
                Confirm & Register in CRM
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
