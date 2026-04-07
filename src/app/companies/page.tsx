"use client";

import { useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import PageHeader from "@/components/page-header";
import { Plus, Search, Building2 } from "lucide-react";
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

    if (debounceTimer) {
      clearTimeout(debounceTimer);
    }

    const timer = setTimeout(() => {
      setSearch(value);
    }, 300);

    setDebounceTimer(timer);
  }, [debounceTimer]);

  const getStatusBadgeColor = (status?: string) => {
    switch (status) {
      case "PROSPECT":
      case "QUALIFIED":
        return "bg-amber-100 text-amber-800 border border-amber-200";
      case "ACTIVE_CUSTOMER":
        return "bg-green-100 text-green-800 border border-green-200";
      case "INACTIVE":
        return "bg-slate-100 text-slate-800 border border-slate-200";
      case "CHURNED":
      case "DO_NOT_CONTACT":
        return "bg-red-100 text-red-800 border border-red-200";
      default:
        return "bg-slate-100 text-slate-800 border border-slate-200";
    }
  };

  const getStatusLabel = (status?: string): string => {
    const labels: Record<string, string> = {
      PROSPECT: "Prospect",
      QUALIFIED: "Qualified",
      ACTIVE_CUSTOMER: "Active Customer",
      INACTIVE: "Inactive",
      CHURNED: "Churned",
      DO_NOT_CONTACT: "Do Not Contact",
    };
    return labels[status || ""] || "—";
  };

  const formatLocation = (city?: string, postcode?: string): string => {
    if (city && postcode) return `${city}, ${postcode}`;
    if (city) return city;
    if (postcode) return postcode;
    return "—";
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
          <div className="relative">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
            <input
              type="text"
              placeholder="Search companies..."
              value={searchInput}
              onChange={(e) => handleSearchChange(e.target.value)}
              className="w-full pl-12 pr-4 py-2.5 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-600 focus:border-transparent"
            />
          </div>
        </div>

        {/* Table */}
        {loading ? (
          <div className="space-y-3">
            {[...Array(5)].map((_, i) => (
              <div
                key={i}
                className="bg-white rounded-lg border border-slate-200 p-4 animate-pulse h-16"
              />
            ))}
          </div>
        ) : companies.length === 0 ? (
          <div className="bg-white rounded-lg border border-slate-200 p-12 text-center">
            <Building2 className="w-12 h-12 text-slate-300 mx-auto mb-4" />
            <p className="text-slate-600 font-medium mb-4">
              No companies yet. Add your first company to get started.
            </p>
            <button
              onClick={() => router.push("/companies/new")}
              className="inline-flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors font-medium"
            >
              <Plus className="w-4 h-4" />
              Add Company
            </button>
          </div>
        ) : (
          <div className="bg-white rounded-lg border border-slate-200 overflow-hidden">
            {/* Table Header */}
            <div className="grid grid-cols-12 gap-4 px-6 py-4 bg-slate-50 border-b border-slate-200 font-medium text-sm text-slate-700">
              <div className="col-span-3">Company</div>
              <div className="col-span-2">Location</div>
              <div className="col-span-2">Status</div>
              <div className="col-span-2">Contacts</div>
              <div className="col-span-2">Deals</div>
              <div className="col-span-1">Created</div>
            </div>

            {/* Table Body */}
            <div className="divide-y divide-slate-200">
              {companies.map((company) => (
                <div
                  key={company.id}
                  onClick={() => router.push(`/companies/${company.id}`)}
                  className="grid grid-cols-12 gap-4 px-6 py-4 hover:bg-slate-50 cursor-pointer transition-colors"
                >
                  {/* Company Column */}
                  <div className="col-span-3">
                    <p className="font-medium text-slate-900">{company.name}</p>
                    {company.tradingName && company.tradingName !== company.name && (
                      <p className="text-xs text-slate-500 mt-1">{company.tradingName}</p>
                    )}
                    {company.industry && (
                      <div className="mt-2">
                        <span className="inline-block px-2 py-1 bg-indigo-50 text-indigo-700 text-xs font-medium rounded">
                          {company.industry}
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Location Column */}
                  <div className="col-span-2 text-sm text-slate-600">
                    {formatLocation(company.city, company.postcode)}
                  </div>

                  {/* Status Column */}
                  <div className="col-span-2">
                    <span
                      className={`inline-block px-2.5 py-1 text-xs font-medium rounded-md border ${getStatusBadgeColor(
                        company.status
                      )}`}
                    >
                      {getStatusLabel(company.status)}
                    </span>
                  </div>

                  {/* Contacts Column */}
                  <div className="col-span-2 text-sm text-slate-600">
                    {company._count?.contacts ? `${company._count.contacts} contact${company._count.contacts !== 1 ? "s" : ""}` : "—"}
                  </div>

                  {/* Deals Column */}
                  <div className="col-span-2 text-sm text-slate-600">
                    {company._count?.deals ? `${company._count.deals} deal${company._count.deals !== 1 ? "s" : ""}` : "—"}
                  </div>

                  {/* Created Column */}
                  <div className="col-span-1 text-sm text-slate-600">
                    {format(new Date(company.createdAt), "d MMM yyyy")}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
