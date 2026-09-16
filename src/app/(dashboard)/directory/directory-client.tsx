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
  Filter,
  RefreshCw,
  Loader2,
  Sparkles,
  AlertCircle,
} from 'lucide-react';
import { getColdVendorsAction, dispatchColdLeadsAction, ColdDirectoryStats } from '@/app/actions/cold-directory-actions';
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
  initialItems: ColdVendorItem[];
  totalCount: number;
  initialPage: number;
  stats: ColdDirectoryStats;
  initialError?: string;
}

export function DirectoryClient({
  initialItems = [],
  totalCount = 0,
  initialPage = 1,
  stats,
  initialError,
}: DirectoryClientProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const [items, setItems] = useState<ColdVendorItem[]>(initialItems || []);
  const [count, setCount] = useState<number>(totalCount || 0);
  const [page, setPage] = useState<number>(initialPage || 1);
  const [totalPages, setTotalPages] = useState<number>(Math.ceil((totalCount || 0) / 50) || 1);
  const [errorMessage, setErrorMessage] = useState<string | null>(initialError || null);

  const [search, setSearch] = useState('');
  const [selectedState, setSelectedState] = useState('all');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [selectedStatus, setSelectedStatus] = useState('all');

  // Multi-select
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  // Dispatch modal
  const [isDispatchModalOpen, setIsDispatchModalOpen] = useState(false);
  const [dispatchBatchSize, setDispatchBatchSize] = useState(500);
  const [isDispatching, setIsDispatching] = useState(false);

  // Fetch with current filters
  const fetchData = (newPage = page, newSearch = search, newState = selectedState, newCat = selectedCategory, newStat = selectedStatus) => {
    startTransition(async () => {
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
      setItems(res.items || []);
      setCount(res.totalCount || 0);
      setPage(res.page || 1);
      setTotalPages(res.totalPages || 1);
      setSelectedIds(new Set());
    });
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    fetchData(1, search, selectedState, selectedCategory, selectedStatus);
  };

  const handleStateChange = (st: string) => {
    setSelectedState(st);
    fetchData(1, search, st, selectedCategory, selectedStatus);
  };

  const handleCategoryChange = (cat: string) => {
    setSelectedCategory(cat);
    fetchData(1, search, selectedState, cat, selectedStatus);
  };

  const handleStatusChange = (stat: string) => {
    setSelectedStatus(stat);
    fetchData(1, search, selectedState, selectedCategory, stat);
  };

  const toggleSelectAll = () => {
    if (selectedIds.size === items.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(items.map((i) => i.id)));
    }
  };

  const toggleSelect = (id: string) => {
    const next = new Set(selectedIds);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setSelectedIds(next);
  };

  // Dispatch selected or batch
  const handleDispatch = async (ids?: string[], batchLimit?: number) => {
    setIsDispatching(true);
    try {
      const res = await dispatchColdLeadsAction({
        leadIds: ids,
        limit: batchLimit,
        state: selectedState,
        category: selectedCategory,
      });

      if (!res.success) {
        toast.error(res.error || 'Dispatch failed.');
        return;
      }

      toast.success(`Successfully dispatched ${res.dispatchedCount?.toLocaleString()} leads to Govardhan's Calling Queue!`);
      setIsDispatchModalOpen(false);
      fetchData();
      router.refresh();
    } catch (err) {
      toast.error('Dispatch failed due to network error.');
    } finally {
      setIsDispatching(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Header / Breadcrumb */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
              <Database className="w-3.5 h-3.5" />
              Master Cold Directory Archive
            </span>
            <span className="text-xs text-zinc-500">• 100% Free Dual-DB Architecture</span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-white flex items-center gap-3">
            Vendor Directory
            <Badge variant="outline" className="bg-zinc-800 text-zinc-300 border-zinc-700 font-mono text-xs">
              {count.toLocaleString()} Records
            </Badge>
          </h1>
          <p className="text-sm text-zinc-400">
            Search, filter, and dispatch leads from your master cold vendor database into your callers' live CRM queues.
          </p>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-2.5">
          <Link href="/contacts">
            <Button variant="outline" size="sm" className="gap-2 border-zinc-800 text-zinc-300 hover:text-white">
              <Users className="w-4 h-4 text-sky-400" />
              Active CRM Contacts (27.2k)
            </Button>
          </Link>
          <Button
            size="sm"
            onClick={() => setIsDispatchModalOpen(true)}
            className="gap-2 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white shadow-lg shadow-emerald-950/40"
          >
            <Send className="w-4 h-4" />
            Dispatch to Calling Queue
          </Button>
        </div>
      </div>

      {/* Error Alert Banner */}
      {errorMessage && (
        <div className="p-4 rounded-xl bg-red-500/10 border border-red-500/30 flex items-start justify-between gap-3 text-red-300">
          <div className="flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-red-400 mt-0.5 shrink-0" />
            <div>
              <h4 className="font-semibold text-sm text-red-200">Database Connection Issue</h4>
              <p className="text-xs text-red-300/90 mt-0.5">{errorMessage}</p>
            </div>
          </div>
          <Button
            size="sm"
            variant="outline"
            onClick={() => fetchData()}
            disabled={isPending}
            className="border-red-500/40 text-red-200 hover:bg-red-500/20 text-xs shrink-0"
          >
            Retry Connection
          </Button>
        </div>
      )}

      {/* KPI Stats Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="p-4 rounded-xl bg-zinc-900/60 border border-zinc-800/80">
          <div className="text-xs text-zinc-400 mb-1 flex items-center justify-between">
            <span>Total Cold Vendors</span>
            <Database className="w-3.5 h-3.5 text-emerald-400" />
          </div>
          <div className="text-2xl font-bold font-mono text-white">
            {(stats?.totalCount ?? count ?? 0).toLocaleString()}
          </div>
          <div className="text-[11px] text-zinc-500 mt-1">Supabase Archive (181 MB used)</div>
        </div>

        <div className="p-4 rounded-xl bg-zinc-900/60 border border-zinc-800/80">
          <div className="text-xs text-zinc-400 mb-1 flex items-center justify-between">
            <span>Pending Outreach</span>
            <Clock className="w-3.5 h-3.5 text-amber-400" />
          </div>
          <div className="text-2xl font-bold font-mono text-amber-400">
            {(stats?.pendingCount ?? 0).toLocaleString()}
          </div>
          <div className="text-[11px] text-zinc-500 mt-1">Available for intern calling</div>
        </div>

        <div className="p-4 rounded-xl bg-zinc-900/60 border border-zinc-800/80">
          <div className="text-xs text-zinc-400 mb-1 flex items-center justify-between">
            <span>Dispatched to Callers</span>
            <CheckCircle2 className="w-3.5 h-3.5 text-sky-400" />
          </div>
          <div className="text-2xl font-bold font-mono text-sky-400">
            {(stats?.dispatchedCount ?? 0).toLocaleString()}
          </div>
          <div className="text-[11px] text-zinc-500 mt-1">Moved to live Neon CRM</div>
        </div>

        <div className="p-4 rounded-xl bg-zinc-900/60 border border-zinc-800/80">
          <div className="text-xs text-zinc-400 mb-1 flex items-center justify-between">
            <span>Registered Sellers</span>
            <Sparkles className="w-3.5 h-3.5 text-purple-400" />
          </div>
          <div className="text-2xl font-bold font-mono text-purple-400">
            27,260
          </div>
          <div className="text-[11px] text-zinc-500 mt-1">Govardhan Team (41 MB on Neon)</div>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="p-4 rounded-xl bg-zinc-900/60 border border-zinc-800 flex flex-col md:flex-row items-center gap-3">
        <form onSubmit={handleSearchSubmit} className="relative flex-1 w-full">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-500" />
          <input
            type="text"
            placeholder="Search 614,000 vendors by Company Name, Mobile, City, or Email..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-24 py-2 bg-zinc-950 border border-zinc-800 rounded-lg text-sm text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-emerald-500"
          />
          <Button
            type="submit"
            size="sm"
            disabled={isPending}
            className="absolute right-1 top-1/2 -translate-y-1/2 h-7 bg-zinc-800 hover:bg-zinc-700 text-xs text-zinc-200"
          >
            {isPending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : 'Search'}
          </Button>
        </form>

        {/* State Filter */}
        <select
          value={selectedState}
          onChange={(e) => handleStateChange(e.target.value)}
          className="w-full md:w-44 px-3 py-2 bg-zinc-950 border border-zinc-800 rounded-lg text-xs text-zinc-300 focus:outline-none focus:border-emerald-500"
        >
          <option value="all">All States (India)</option>
          {CANONICAL_INDIAN_STATES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>

        {/* Category Filter */}
        <select
          value={selectedCategory}
          onChange={(e) => handleCategoryChange(e.target.value)}
          className="w-full md:w-44 px-3 py-2 bg-zinc-950 border border-zinc-800 rounded-lg text-xs text-zinc-300 focus:outline-none focus:border-emerald-500"
        >
          <option value="all">All Categories</option>
          {(stats?.topCategories || []).map((c) => (
            <option key={c.category} value={c.category}>
              {c.category} ({c.count.toLocaleString()})
            </option>
          ))}
        </select>

        {/* Status Filter */}
        <select
          value={selectedStatus}
          onChange={(e) => handleStatusChange(e.target.value)}
          className="w-full md:w-36 px-3 py-2 bg-zinc-950 border border-zinc-800 rounded-lg text-xs text-zinc-300 focus:outline-none focus:border-emerald-500"
        >
          <option value="all">All Statuses</option>
          <option value="pending">Pending</option>
          <option value="dispatched">Dispatched</option>
          <option value="converted_registered">Registered</option>
        </select>

        {/* Refresh */}
        <Button
          variant="outline"
          size="sm"
          onClick={() => fetchData()}
          disabled={isPending}
          className="border-zinc-800 text-zinc-400 hover:text-white shrink-0"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isPending ? 'animate-spin' : ''}`} />
        </Button>
      </div>

      {/* Action Strip for Selected Items */}
      {selectedIds.size > 0 && (
        <div className="p-3 bg-emerald-500/10 border border-emerald-500/20 rounded-lg flex items-center justify-between animate-in fade-in duration-200">
          <div className="text-xs text-emerald-300 font-medium">
            {selectedIds.size.toLocaleString()} cold vendors selected
          </div>
          <Button
            size="sm"
            onClick={() => handleDispatch(Array.from(selectedIds))}
            disabled={isDispatching}
            className="bg-emerald-600 hover:bg-emerald-500 text-white text-xs h-7 gap-1.5"
          >
            {isDispatching ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
            Dispatch Selected to Calling Queue
          </Button>
        </div>
      )}

      {/* Directory Data Table */}
      <div className="rounded-xl border border-zinc-800 overflow-hidden bg-zinc-900/40">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-zinc-900/90 text-zinc-400 border-b border-zinc-800 uppercase tracking-wider font-semibold text-[10px]">
              <tr>
                <th className="p-3 w-10 text-center">
                  <input
                    type="checkbox"
                    checked={items.length > 0 && selectedIds.size === items.length}
                    onChange={toggleSelectAll}
                    className="rounded border-zinc-700 bg-zinc-800 text-emerald-600 focus:ring-emerald-500"
                  />
                </th>
                <th className="p-3">Company & Industry</th>
                <th className="p-3">Mobile & Email</th>
                <th className="p-3">Location</th>
                <th className="p-3">Website</th>
                <th className="p-3">Status</th>
                <th className="p-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800/60 text-zinc-300">
              {items.length === 0 ? (
                <tr>
                  <td colSpan={7} className="p-12 text-center text-zinc-500">
                    {isPending ? (
                      <div className="flex items-center justify-center gap-2">
                        <Loader2 className="w-4 h-4 animate-spin text-emerald-400" />
                        <span>Searching master directory...</span>
                      </div>
                    ) : errorMessage ? (
                      <div className="flex flex-col items-center justify-center gap-2 text-red-400 py-4">
                        <AlertCircle className="w-6 h-6 text-red-400" />
                        <span className="text-xs">{errorMessage}</span>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => fetchData()}
                          className="mt-2 text-xs border-zinc-700 text-zinc-300 hover:text-white"
                        >
                          Retry Query
                        </Button>
                      </div>
                    ) : (
                      'No matching cold vendors found for this search/filter.'
                    )}
                  </td>
                </tr>
              ) : (
                items.map((item) => (
                  <tr
                    key={item.id}
                    className={`hover:bg-zinc-800/30 transition-colors ${
                      selectedIds.has(item.id) ? 'bg-emerald-500/5' : ''
                    }`}
                  >
                    <td className="p-3 text-center">
                      <input
                        type="checkbox"
                        checked={selectedIds.has(item.id)}
                        onChange={() => toggleSelect(item.id)}
                        className="rounded border-zinc-700 bg-zinc-800 text-emerald-600 focus:ring-emerald-500"
                      />
                    </td>
                    <td className="p-3">
                      <div className="font-medium text-white flex items-center gap-2">
                        <Building2 className="w-3.5 h-3.5 text-zinc-500 shrink-0" />
                        <span className="truncate max-w-[220px]" title={item.companyName}>
                          {item.companyName}
                        </span>
                      </div>
                      {item.category && (
                        <div className="mt-1">
                          <span className="inline-block px-1.5 py-0.5 rounded text-[10px] bg-zinc-800 text-zinc-400 font-mono">
                            {item.category}
                          </span>
                        </div>
                      )}
                    </td>

                    <td className="p-3">
                      <div className="flex items-center gap-1.5 font-mono text-zinc-200">
                        <Phone className="w-3 h-3 text-emerald-400" />
                        <a href={`tel:${item.phone}`} className="hover:underline">
                          {item.phone}
                        </a>
                      </div>
                      {item.primaryEmail && (
                        <div className="flex items-center gap-1.5 text-[11px] text-zinc-400 mt-1">
                          <Mail className="w-3 h-3 text-zinc-500" />
                          <span className="truncate max-w-[180px]" title={item.primaryEmail}>
                            {item.primaryEmail}
                          </span>
                        </div>
                      )}
                    </td>

                    <td className="p-3">
                      <div className="flex items-center gap-1.5 text-zinc-300">
                        <MapPin className="w-3 h-3 text-amber-400/80 shrink-0" />
                        <span>{item.city || '—'}, {item.state || 'India'}</span>
                      </div>
                      {item.pincode && (
                        <span className="text-[10px] text-zinc-500 font-mono ml-4">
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
                          className="inline-flex items-center gap-1 text-[11px] text-sky-400 hover:underline max-w-[140px] truncate"
                        >
                          <Globe className="w-3 h-3" />
                          Visit
                        </a>
                      ) : (
                        <span className="text-zinc-600">—</span>
                      )}
                    </td>

                    <td className="p-3">
                      {item.status === 'pending' ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium bg-amber-500/10 text-amber-400 border border-amber-500/20">
                          <Clock className="w-2.5 h-2.5" />
                          Pending
                        </span>
                      ) : item.status === 'dispatched' ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium bg-sky-500/10 text-sky-400 border border-sky-500/20">
                          <CheckCircle2 className="w-2.5 h-2.5" />
                          In Queue
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium bg-purple-500/10 text-purple-400 border border-purple-500/20">
                          <Sparkles className="w-2.5 h-2.5" />
                          Registered
                        </span>
                      )}
                    </td>

                    <td className="p-3 text-right">
                      {item.status === 'pending' ? (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleDispatch([item.id])}
                          disabled={isDispatching}
                          className="h-6 text-[11px] px-2 text-emerald-400 hover:text-emerald-300 hover:bg-emerald-950/30"
                        >
                          Dispatch
                          <ArrowRight className="w-3 h-3 ml-1" />
                        </Button>
                      ) : (
                        <span className="text-[11px] text-zinc-500">Live</span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Bar */}
        <div className="p-3.5 bg-zinc-950/60 border-t border-zinc-800 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-zinc-400">
          <div>
            Showing <span className="font-mono text-zinc-200">{((page - 1) * 50 + 1).toLocaleString()}</span> to{' '}
            <span className="font-mono text-zinc-200">
              {Math.min(page * 50, count).toLocaleString()}
            </span>{' '}
            of <span className="font-mono text-zinc-200">{count.toLocaleString()}</span> vendors
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={page <= 1 || isPending}
              onClick={() => fetchData(page - 1)}
              className="h-7 text-xs border-zinc-800"
            >
              Previous
            </Button>
            <span className="text-xs text-zinc-400 font-mono px-2">
              Page {page.toLocaleString()} of {totalPages.toLocaleString()}
            </span>
            <Button
              variant="outline"
              size="sm"
              disabled={page >= totalPages || isPending}
              onClick={() => fetchData(page + 1)}
              className="h-7 text-xs border-zinc-800"
            >
              Next
            </Button>
          </div>
        </div>
      </div>

      {/* Batch Dispatch Modal */}
      {isDispatchModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-150">
          <div className="bg-zinc-900 border border-zinc-800 rounded-xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Send className="w-5 h-5 text-emerald-400" />
                <h3 className="text-lg font-bold text-white">Dispatch to Calling Queue</h3>
              </div>
              <button
                onClick={() => setIsDispatchModalOpen(false)}
                className="text-zinc-500 hover:text-zinc-300 text-sm"
              >
                ✕
              </button>
            </div>

            <p className="text-xs text-zinc-400">
              Select how many pending cold leads from Supabase you would like to move into your live Neon CRM queue for callers/interns.
            </p>

            <div className="space-y-2">
              <label className="text-xs font-medium text-zinc-300">Batch Size</label>
              <div className="grid grid-cols-4 gap-2">
                {[100, 500, 1000, 2500].map((size) => (
                  <button
                    key={size}
                    type="button"
                    onClick={() => setDispatchBatchSize(size)}
                    className={`py-2 text-xs font-mono font-medium rounded-lg border transition-all ${
                      dispatchBatchSize === size
                        ? 'bg-emerald-600/20 border-emerald-500 text-emerald-300'
                        : 'bg-zinc-950 border-zinc-800 text-zinc-400 hover:border-zinc-700'
                    }`}
                  >
                    {size.toLocaleString()}
                  </button>
                ))}
              </div>
            </div>

            <div className="p-3 bg-zinc-950 rounded-lg border border-zinc-800 text-xs space-y-1.5">
              <div className="flex justify-between text-zinc-400">
                <span>Filter applied:</span>
                <span className="text-zinc-200 font-medium">
                  {selectedState === 'all' ? 'All India' : selectedState} •{' '}
                  {selectedCategory === 'all' ? 'All Categories' : selectedCategory}
                </span>
              </div>
              <div className="flex justify-between text-zinc-400">
                <span>Target Queue:</span>
                <span className="text-emerald-400 font-medium">Govardhan Team (Cold Database)</span>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setIsDispatchModalOpen(false)}
                disabled={isDispatching}
                className="border-zinc-800 text-zinc-400"
              >
                Cancel
              </Button>
              <Button
                size="sm"
                disabled={isDispatching}
                onClick={() => handleDispatch(undefined, dispatchBatchSize)}
                className="bg-emerald-600 hover:bg-emerald-500 text-white gap-2"
              >
                {isDispatching ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
                Confirm & Dispatch {dispatchBatchSize.toLocaleString()} Leads
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
