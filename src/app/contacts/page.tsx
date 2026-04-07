"use client";

import { useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import PageHeader from "@/components/page-header";
import { Plus, Search, User, Star, UserCheck } from "lucide-react";
import { format } from "date-fns";

interface Contact {
  id: string;
  firstName: string;
  lastName: string;
  email?: string;
  mobile?: string;
  directPhone?: string;
  jobTitle?: string;
  department?: string;
  isPrimaryContact?: boolean;
  isDecisionMaker?: boolean;
  status: string;
  company?: { id: string; name: string } | null;
  createdAt: string;
}

const AVATAR_COLOURS = [
  "bg-red-500",
  "bg-orange-500",
  "bg-amber-500",
  "bg-emerald-500",
  "bg-blue-500",
  "bg-violet-500",
];

export default function ContactsPage() {
  const router = useRouter();
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [debounceTimer, setDebounceTimer] = useState<NodeJS.Timeout>();

  useEffect(() => {
    const fetchContacts = async () => {
      try {
        setLoading(true);
        const params = new URLSearchParams();
        if (search) params.append("search", search);
        const res = await fetch(`/api/contacts?${params}`);
        if (!res.ok) throw new Error("Failed to fetch contacts");
        const data = await res.json();
        setContacts(data);
      } catch (err) {
        console.error(err);
        setContacts([]);
      } finally {
        setLoading(false);
      }
    };

    fetchContacts();
  }, [search]);

  const handleSearchChange = useCallback(
    (value: string) => {
      setSearchInput(value);
      if (debounceTimer) clearTimeout(debounceTimer);
      const timer = setTimeout(() => setSearch(value), 300);
      setDebounceTimer(timer);
    },
    [debounceTimer]
  );

  const getAvatarColour = (firstName: string): string => {
    const charCode = firstName.charAt(0).toUpperCase().charCodeAt(0);
    return AVATAR_COLOURS[charCode % AVATAR_COLOURS.length];
  };

  const getStatusBadgeStyle = (status: string) => {
    const map: Record<string, string> = {
      LEAD: "bg-amber-100 text-amber-800 border-amber-200",
      ACTIVE: "bg-green-100 text-green-800 border-green-200",
      CUSTOMER: "bg-green-100 text-green-800 border-green-200",
      INACTIVE: "bg-slate-100 text-slate-600 border-slate-200",
      CHURNED: "bg-red-100 text-red-800 border-red-200",
      DO_NOT_CONTACT: "bg-red-100 text-red-800 border-red-200",
    };
    return map[status] || "bg-slate-100 text-slate-600 border-slate-200";
  };

  const getStatusLabel = (status: string): string => {
    const labels: Record<string, string> = {
      LEAD: "Lead",
      ACTIVE: "Active",
      CUSTOMER: "Customer",
      INACTIVE: "Inactive",
      CHURNED: "Churned",
      DO_NOT_CONTACT: "Do Not Contact",
    };
    return labels[status] || status;
  };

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
        <div className="mb-6">
          <div className="relative">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
            <input
              type="text"
              placeholder="Search by name or email..."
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
        ) : contacts.length === 0 ? (
          <div className="bg-white rounded-lg border border-slate-200 p-12 text-center">
            <User className="w-12 h-12 text-slate-300 mx-auto mb-4" />
            <p className="text-slate-600 font-medium mb-4">
              No contacts yet. Add your first contact to get started.
            </p>
            <button
              onClick={() => router.push("/contacts/new")}
              className="inline-flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors font-medium"
            >
              <Plus className="w-4 h-4" />
              Add Contact
            </button>
          </div>
        ) : (
          <div className="bg-white rounded-lg border border-slate-200 overflow-hidden">
            {/* Table Header */}
            <table className="w-full">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200">
                  <th className="text-left px-6 py-3 text-sm font-medium text-slate-700">
                    Contact
                  </th>
                  <th className="text-left px-6 py-3 text-sm font-medium text-slate-700">
                    Company
                  </th>
                  <th className="text-left px-6 py-3 text-sm font-medium text-slate-700">
                    Email
                  </th>
                  <th className="text-left px-6 py-3 text-sm font-medium text-slate-700">
                    Phone
                  </th>
                  <th className="text-left px-6 py-3 text-sm font-medium text-slate-700">
                    Department
                  </th>
                  <th className="text-left px-6 py-3 text-sm font-medium text-slate-700">
                    Status
                  </th>
                  <th className="text-center px-4 py-3 text-sm font-medium text-slate-700 w-12" title="Primary Contact">
                    <UserCheck className="w-4 h-4 mx-auto text-slate-400" />
                  </th>
                  <th className="text-center px-4 py-3 text-sm font-medium text-slate-700 w-12" title="Decision Maker">
                    <Star className="w-4 h-4 mx-auto text-slate-400" />
                  </th>
                  <th className="text-left px-6 py-3 text-sm font-medium text-slate-700">
                    Created
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {contacts.map((contact) => (
                  <tr
                    key={contact.id}
                    onClick={() => router.push(`/contacts/${contact.id}`)}
                    className="hover:bg-slate-50 cursor-pointer transition-colors"
                  >
                    {/* Contact */}
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <div
                          className={`w-9 h-9 rounded-full ${getAvatarColour(
                            contact.firstName
                          )} flex items-center justify-center text-white font-medium text-sm flex-shrink-0`}
                        >
                          {contact.firstName.charAt(0)}
                          {contact.lastName.charAt(0)}
                        </div>
                        <div>
                          <p className="font-medium text-slate-900">
                            {contact.firstName} {contact.lastName}
                          </p>
                          {contact.jobTitle && (
                            <p className="text-xs text-slate-500">
                              {contact.jobTitle}
                            </p>
                          )}
                        </div>
                      </div>
                    </td>

                    {/* Company */}
                    <td className="px-6 py-4">
                      {contact.company ? (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            router.push(`/companies/${contact.company!.id}`);
                          }}
                          className="text-sm text-indigo-600 hover:text-indigo-700 font-medium"
                        >
                          {contact.company.name}
                        </button>
                      ) : (
                        <span className="text-sm text-slate-400">—</span>
                      )}
                    </td>

                    {/* Email */}
                    <td className="px-6 py-4">
                      <span className="text-sm text-slate-600 truncate max-w-[200px] block">
                        {contact.email || "—"}
                      </span>
                    </td>

                    {/* Phone */}
                    <td className="px-6 py-4">
                      <span className="text-sm text-slate-600">
                        {contact.mobile || contact.directPhone || "—"}
                      </span>
                    </td>

                    {/* Department */}
                    <td className="px-6 py-4">
                      <span className="text-sm text-slate-600">
                        {contact.department || "—"}
                      </span>
                    </td>

                    {/* Status */}
                    <td className="px-6 py-4">
                      <span
                        className={`inline-block px-2.5 py-1 text-xs font-medium rounded-md border ${getStatusBadgeStyle(
                          contact.status
                        )}`}
                      >
                        {getStatusLabel(contact.status)}
                      </span>
                    </td>

                    {/* Primary Contact */}
                    <td className="px-4 py-4 text-center">
                      {contact.isPrimaryContact && (
                        <UserCheck className="w-4 h-4 text-indigo-500 mx-auto" />
                      )}
                    </td>

                    {/* Decision Maker */}
                    <td className="px-4 py-4 text-center">
                      {contact.isDecisionMaker && (
                        <Star className="w-4 h-4 text-yellow-500 fill-yellow-500 mx-auto" />
                      )}
                    </td>

                    {/* Created */}
                    <td className="px-6 py-4">
                      <span className="text-sm text-slate-500">
                        {format(new Date(contact.createdAt), "d MMM yyyy")}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
