"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import PageHeader from "@/components/page-header";
import DataTable, { Column } from "@/components/data-table";
import Badge from "@/components/badge";
import { Plus, Search } from "lucide-react";
import { format } from "date-fns";

interface Company {
  id: string;
  name: string;
  industry?: string;
  size?: "SOLE_TRADER" | "SMALL" | "MEDIUM" | "LARGE" | "ENTERPRISE";
  city?: string;
  createdAt: string;
}

export default function CompaniesPage() {
  const router = useRouter();
  const [companies, setCompanies] = useState<Company[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [searchInput, setSearchInput] = useState("");

  useEffect(() => {
    const fetchCompanies = async () => {
      try {
        const params = new URLSearchParams();
        if (search) params.append("search", search);
        const res = await fetch(`/api/companies?${params}`);
        if (!res.ok) throw new Error("Failed to fetch companies");
        const data = await res.json();
        setCompanies(data);
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };

    fetchCompanies();
  }, [search]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setSearch(searchInput);
  };

  const getSizeVariant = (
    size?: Company["size"]
  ): "success" | "warning" | "error" | "info" | "neutral" => {
    const variants: Record<string, "success" | "warning" | "error" | "info" | "neutral"> = {
      SOLE_TRADER: "neutral",
      SMALL: "info",
      MEDIUM: "warning",
      LARGE: "success",
      ENTERPRISE: "success",
    };
    return variants[size || ""] || "neutral";
  };

  const getSizeLabel = (size?: Company["size"]): string => {
    const labels: Record<string, string> = {
      SOLE_TRADER: "Sole Trader",
      SMALL: "2-10 employees",
      MEDIUM: "11-50 employees",
      LARGE: "51-200 employees",
      ENTERPRISE: "200+ employees",
    };
    return labels[size || ""] || "-";
  };

  const columns: Column<Company>[] = [
    {
      header: "Name",
      accessor: "name",
    },
    {
      header: "Industry",
      accessor: "industry",
      render: (industry) => industry || "-",
    },
    {
      header: "Size",
      accessor: "size",
      render: (size) => (
        <Badge variant={getSizeVariant(size as Company["size"])}>
          {getSizeLabel(size as Company["size"])}
        </Badge>
      ),
    },
    {
      header: "City",
      accessor: "city",
      render: (city) => city || "-",
    },
    {
      header: "Created",
      accessor: "createdAt",
      render: (date) => format(new Date(String(date)), "dd MMM yyyy"),
    },
  ];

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
        <form onSubmit={handleSearch} className="mb-6">
          <div className="relative">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
            <input
              type="text"
              placeholder="Search by name or industry..."
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              className="w-full pl-12 pr-4 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-600"
            />
          </div>
        </form>

        {/* Table */}
        <DataTable<Company>
          columns={columns}
          data={companies}
          loading={loading}
          onRowClick={(company) => router.push(`/companies/${company.id}`)}
        />
      </div>
    </div>
  );
}
