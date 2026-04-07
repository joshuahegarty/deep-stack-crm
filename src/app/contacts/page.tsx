"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import PageHeader from "@/components/page-header";
import DataTable, { Column } from "@/components/data-table";
import Badge from "@/components/badge";
import { Plus, Search } from "lucide-react";
import { format } from "date-fns";

interface Contact {
  id: string;
  firstName: string;
  lastName: string;
  email?: string;
  status: "ACTIVE" | "INACTIVE" | "LEAD" | "CUSTOMER" | "CHURNED";
  company?: { name: string } | null;
  createdAt: string;
}

export default function ContactsPage() {
  const router = useRouter();
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [searchInput, setSearchInput] = useState("");

  useEffect(() => {
    const fetchContacts = async () => {
      try {
        const params = new URLSearchParams();
        if (search) params.append("search", search);
        const res = await fetch(`/api/contacts?${params}`);
        if (!res.ok) throw new Error("Failed to fetch contacts");
        const data = await res.json();
        setContacts(data);
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };

    fetchContacts();
  }, [search]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setSearch(searchInput);
  };

  const getStatusVariant = (
    status: Contact["status"]
  ): "success" | "warning" | "error" | "info" | "neutral" => {
    const variants: Record<Contact["status"], "success" | "warning" | "error" | "info" | "neutral"> = {
      ACTIVE: "success",
      INACTIVE: "neutral",
      LEAD: "warning",
      CUSTOMER: "success",
      CHURNED: "error",
    };
    return variants[status];
  };

  const columns: Column<Contact>[] = [
    {
      header: "Name",
      accessor: "firstName",
      render: (_, row) => `${row.firstName} ${row.lastName}`,
    },
    {
      header: "Email",
      accessor: "email",
      render: (email) => String(email) || "-",
    },
    {
      header: "Company",
      accessor: "firstName",
      render: (_, row) => row.company?.name || "-",
    },
    {
      header: "Status",
      accessor: "status",
      render: (status) => (
        <Badge variant={getStatusVariant(status as Contact["status"])}>
          {String(status)}
        </Badge>
      ),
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
        title="Contacts"
        action={
          <button
            onClick={() => router.push("/contacts/new")}
            className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors font-medium"
          >
            <Plus className="w-4 h-4" />
            Add Contact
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
              placeholder="Search by name or email..."
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              className="w-full pl-12 pr-4 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-600"
            />
          </div>
        </form>

        {/* Table */}
        <DataTable<Contact>
          columns={columns}
          data={contacts}
          loading={loading}
          onRowClick={(contact) => router.push(`/contacts/${contact.id}`)}
        />
      </div>
    </div>
  );
}
