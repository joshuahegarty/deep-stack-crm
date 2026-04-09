"use client";

import { useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import PageHeader from "@/components/page-header";
import { Plus, Search, Building2, ChevronRight, Users, TrendingUp } from "lucide-react";
import { format } from "date-fns";

interface Company {
  id: string;
  name: string;
  tradingName?: string;
  industry?: string;
  city?: string;
  postcode?: string;
  status?: "PROSPECT" | "QUALIFIED" | "ACTIVE_CUSTOMER" | "INACTIVE" | "CHURNED" | "DO_NOT_CONTACT";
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
    const configs: Record<string, { label: string; bg: string; text: string; border: string }> = {
      PROSPECT: { label: "Prospect", bg: "bg-amber-50", text: "text-amber-700", border: "border-amber-200" },
      QUALIFIED: { label: "Qualified", bg: "bg-blue-50", text: "text-blue-700", border: "border-blue-200" },
      ACTIVE_CUSTOMER: { label: "Active Customer", bg: "bg-green-50", text: "text-green-700", border: "border-green-200" },
      INACTIVE: { label: "Inactive", bg: "bg-slate-50", text: "text-slate-600", border: "border-slate-200" },
      CHURNED: { label: "Churned", bg: "bg-red-50", text: "text-red-700", border: "border-red-200" },
      DO_NOT_CONTACT: { label: "Do Not Contact", bg: "bg-red-50", text: "text-red-700", border: "border-red-200" },
    };
    const config = configs[status || ""] || { label: "—", bg: "bg-slate-50", text: "text-slate-600", border: "border-slate-200" };
    return config;
  };

  return (
    <div>
      <PageHeader
        title="Companies"
        action={
          <button
            onClick={() => router.push("/companies/new")}
            className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors font-medium"
          >
            <Plus className="w-4 h-4" />
            Add Company
          </button>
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
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {[...Array(6)].map((_, i) => (
              <div key={i} className="bg-white rounded-xl border border-slate-200 p-5 animate-pulse">
                <div className="flex items-center gap-4 mb-4">
                  <div className="w-11 h-11 rounded-xl bg-slate-200" />
                  <div className="flex-1">
                    <div className="h-4 bg-slate-200 rounded w-32 mb-2" />
                    <div className="h-3 bg-slate-100 rounded w-24" />
                  </div>
                </div>
                <div className="space-y-2">
                  <div className="h-3 bg-slate-100 rounded w-full" />
                  <div className="h-3 bg-slate-100 rounded w-2/3" />
                </div>
              </div>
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
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {companies.map((company) => {
              const statusConfig = getStatusBadge(company.status);
              return (
                <div
                  key={company.id}
                  onClick={() => router.push(`/companies/${company.id}`)}
                  className="group bg-white rounded-xl border border-slate-200 hover:border-indigo-200 hover:shadow-lg hover:shadow-indigo-500/5 transition-all duration-200 cursor-pointer overflow-hidden"
                >
                  {/* Card top accent */}
                  <div className={`h-1 bg-gradient-to-r ${getGradient(company.id)}`} />

                  <div className="p-5">
                    {/* Header row */}
                    <div className="flex items-start gap-3.5 mb-3">
                      {/* Avatar */}
                      <div className={`w-11 h-11 rounded-xl bg-gradient-to-br ${getGradient(company.id)} flex items-center justify-center text-white text-base font-bold flex-shrink-0 shadow-sm`}>
                        {company.name[0]}
                      </div>

                      <div className="flex-1 min-w-0">
                        <h3 className="font-semibold text-slate-900 truncate text-[15px] group-hover:text-indigo-700 transition-colors">
                          {company.name}
                        </h3>
                        {company.tradingName && company.tradingName !== company.name && (
                          <p className="text-xs text-slate-400 truncate">t/a {company.tradingName}</p>
                        )}
                      </div>

                      <ChevronRight className="w-4 h-4 text-slate-300 group-hover:text-indigo-400 transition-colors flex-shrink-0 mt-1" />
                    </div>

                    {/* Status + industry badges */}
                    <div className="flex items-center gap-2 mb-3 flex-wrap">
                      <span className={`inline-flex items-center px-2 py-0.5 rounded-md text-xs font-medium border ${statusConfig.bg} ${statusConfig.text} ${statusConfig.border}`}>
                        {statusConfig.label}
                      </span>
                      {company.industry && (
                        <span className="inline-flex items-center px-2 py-0.5 bg-indigo-50 text-indigo-600 rounded-md text-xs font-medium">
                          {company.industry}
                        </span>
                      )}
                    </div>

                    {/* Info rows */}
                    <div className="space-y-1.5">
                      {(company.city || company.postcode) && (
                        <p className="text-xs text-slate-500">
                          {company.city}{company.city && company.postcode ? ", " : ""}{company.postcode}
                        </p>
                      )}
                    </div>

                    {/* Footer stats */}
                    <div className="mt-3 pt-3 border-t border-slate-100 flex items-center gap-4">
                      <div className="flex items-center gap-1.5 text-xs text-slate-500">
                        <Users className="w-3.5 h-3.5 text-slate-400" />
                        <span>{company._count?.contacts || 0} contact{(company._count?.contacts || 0) !== 1 ? "s" : ""}</span>
                      </div>
                      <div className="flex items-center gap-1.5 text-xs text-slate-500">
                        <TrendingUp className="w-3.5 h-3.5 text-slate-400" />
                        <span>{company._count?.deals || 0} deal{(company._count?.deals || 0) !== 1 ? "s" : ""}</span>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
