"use client";

import { useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import PageHeader from "@/components/page-header";
import { Plus, Search, Building2, Users, TrendingUp } from "lucide-react";
import { format } from "date-fns";

interface Company {
  id: string;
  name: string;
  tradingName?: string;
  industry?: string;
  city?: string;
  postcode?: string;
  status?: "SUSPECT" | "PROSPECT" | "QUALIFIED" | "ONBOARDING" | "CUSTOMER" | "LOST";
  createdAt: string;
  _count?: {
    contacts?: number;
    deals?: number;
  };
}

const AVATAR_GRADIENTS = [
  "from-indigo-500 to-purple-600",
  "from-rose-500 to-pink-600",
  "from-amber-500 to-orange-600",
  "from-emerald-500 to-teal-600",
  "from-blue-500 to-cyan-600",
  "from-violet-500 to-fuchsia-600",
  "from-red-500 to-rose-600",
  "from-sky-500 to-blue-600",
];

export default function CompaniesPage() {
  const router = useRouter();
  const [companies, setCompanies] = useState<Company[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [debounceTimer, setDebounceTimer] = useState<NodeJS.Timeout>();
  const [recomputing, setRecomputing] = useState(false);
  const [recomputeMsg, setRecomputeMsg] = useState<string | null>(null);

  const handleRecompute = async () => {
    setRecomputing(true);
    setRecomputeMsg(null);
    try {
      const res = await fetch("/api/companies/recompute-statuses", { method: "POST" });
      const data = await res.json();
      if (!res.ok || !data.ok) throw new Error(data.error || "Failed");
      setRecomputeMsg(`Updated ${data.updated} of ${data.total} companies.`);
      // Reload the list so new statuses show immediately.
      const reload = await fetch("/api/companies");
      if (reload.ok) setCompanies(await reload.json());
    } catch (err) {
      setRecomputeMsg(err instanceof Error ? err.message : "Failed");
    } finally {
      setRecomputing(false);
    }
  };

  useEffect(() => {
    const fetchCompanies = async () => {
      try {
        setLoading(true);
        const params = new URLSearchParams();
        if (search) params.append("search", search);
        const res = await fetch(`/api/companies?${params}`);
        if (!res.ok) throw new Error("Failed to fetch companies");
        const data = await res.json();
        setCompanies(data);
      } catch (err) {
        console.error(err);
        setCompanies([]);
      } finally {
        setLoading(false);
      }
    };

    fetchCompanies();
  }, [search]);

  const handleSearchChange = useCallback((value: string) => {
    setSearchInput(value);
    if (debounceTimer) clearTimeout(debounceTimer);
    const timer = setTimeout(() => setSearch(value), 300);
    setDebounceTimer(timer);
  }, [debounceTimer]);

  const getGradient = (id: string): string => {
    const code = id.charCodeAt(0) + (id.length > 1 ? id.charCodeAt(1) : 0);
    return AVATAR_GRADIENTS[code % AVATAR_GRADIENTS.length];
  };

  const getStatusBadge = (status?: string) => {
    const configs: Record<string, { label: string; classes: string }> = {
      SUSPECT: { label: "Suspect", classes: "bg-slate-50 text-slate-600 border-slate-200" },
      PROSPECT: { label: "Prospect", classes: "bg-amber-50 text-amber-700 border-amber-200" },
      QUALIFIED: { label: "Qualified", classes: "bg-blue-50 text-blue-700 border-blue-200" },
      ONBOARDING: { label: "Onboarding", classes: "bg-indigo-50 text-indigo-700 border-indigo-200" },
      CUSTOMER: { label: "Customer", classes: "bg-green-50 text-green-700 border-green-200" },
      LOST: { label: "Lost", classes: "bg-red-50 text-red-700 border-red-200" },
    };
    return configs[status || ""] || { label: "—", classes: "bg-slate-50 text-slate-600 border-slate-200" };
  };

  return (
    <div>
      <PageHeader
        title="Companies"
        action={
          <div className="flex items-center gap-2">
            {recomputeMsg && (
              <span className="text-xs text-slate-500">{recomputeMsg}</span>
            )}
            <button
              onClick={handleRecompute}
              disabled={recomputing}
              className="flex items-center gap-2 px-3 py-2 bg-white border border-slate-300 text-slate-700 rounded-lg hover:bg-slate-50 transition-colors text-sm font-medium disabled:opacity-60"
              title="Recompute every company's status from its current deals and activity"
            >
              {recomputing ? "Recomputing…" : "Recompute statuses"}
            </button>
            <button
              onClick={() => router.push("/companies/new")}
              className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors font-medium"
            >
              <Plus className="w-4 h-4" />
              Add Company
            </button>
          </div>
        }
      />

      <div className="p-8">
        {/* Search */}
        <div className="mb-6">
          <div className="relative max-w-md">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              type="text"
              placeholder="Search companies..."
              value={searchInput}
              onChange={(e) => handleSearchChange(e.target.value)}
              className="w-full pl-11 pr-4 py-2.5 bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-400 transition-all shadow-sm"
            />
          </div>
          {!loading && companies.length > 0 && (
            <p className="text-xs text-slate-400 mt-2">{companies.length} compan{companies.length !== 1 ? "ies" : "y"}</p>
          )}
        </div>

        {/* Loading */}
        {loading ? (
          <div className="space-y-2">
            {[...Array(6)].map((_, i) => (
              <div key={i} className="bg-white rounded-xl border border-slate-200 p-4 animate-pulse h-16" />
            ))}
          </div>
        ) : companies.length === 0 ? (
          <div className="bg-white rounded-xl border border-slate-200 p-16 text-center">
            <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center mx-auto mb-4">
              <Building2 className="w-8 h-8 text-white" />
            </div>
            <h3 className="text-lg font-semibold text-slate-900 mb-2">No companies yet</h3>
            <p className="text-slate-500 mb-6 text-sm">Add your first company to get started.</p>
            <button
              onClick={() => router.push("/companies/new")}
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors font-medium"
            >
              <Plus className="w-4 h-4" />
              Add Company
            </button>
          </div>
        ) : (
          <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-sm">
            {/* List */}
            <div className="divide-y divide-slate-100">
              {companies.map((company) => {
                const statusConfig = getStatusBadge(company.status);
                return (
                  <div
                    key={company.id}
                    onClick={() => router.push(`/companies/${company.id}`)}
                    className="group flex items-center gap-4 px-5 py-3.5 hover:bg-slate-50 cursor-pointer transition-colors"
                  >
                    {/* Avatar */}
                    <div className={`w-9 h-9 rounded-lg bg-gradient-to-br ${getGradient(company.id)} flex items-center justify-center text-white text-sm font-bold flex-shrink-0`}>
                      {company.name[0]}
                    </div>

                    {/* Name + trading name */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="font-semibold text-slate-900 truncate text-sm group-hover:text-indigo-700 transition-colors">
                          {company.name}
                        </p>
                        {company.tradingName && company.tradingName !== company.name && (
                          <span className="text-xs text-slate-400 truncate hidden sm:inline">t/a {company.tradingName}</span>
                        )}
                      </div>
                      {company.industry && (
                        <p className="text-xs text-slate-500 mt-0.5">{company.industry}</p>
                      )}
                    </div>

                    {/* Location */}
                    <div className="hidden md:block text-xs text-slate-500 w-28 truncate text-right">
                      {company.city || company.postcode ? `${company.city || ""}${company.city && company.postcode ? ", " : ""}${company.postcode || ""}` : ""}
                    </div>

                    {/* Status */}
                    <div className="hidden sm:block">
                      <span className={`inline-flex items-center px-2 py-0.5 rounded-md text-xs font-medium border ${statusConfig.classes}`}>
                        {statusConfig.label}
                      </span>
                    </div>

                    {/* Stats */}
                    <div className="hidden lg:flex items-center gap-3 text-xs text-slate-500 flex-shrink-0">
                      <span className="flex items-center gap-1">
                        <Users className="w-3.5 h-3.5 text-slate-400" />
                        {company._count?.contacts || 0}
                      </span>
                      <span className="flex items-center gap-1">
                        <TrendingUp className="w-3.5 h-3.5 text-slate-400" />
                        {company._count?.deals || 0}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
