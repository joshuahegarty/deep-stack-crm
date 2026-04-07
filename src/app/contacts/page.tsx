"use client";

import { useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import PageHeader from "@/components/page-header";
import { Plus, Search, User, Star } from "lucide-react";
import { format } from "date-fns";

interface Contact {
  id: string;
  firstName: string;
  lastName: string;
  email?: string;
  mobile?: string;
  directPhone?: string;
  jobTitle?: string;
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

      if (debounceTimer) {
        clearTimeout(debounceTimer);
      }

      const timer = setTimeout(() => {
        setSearch(value);
      }, 300);

      setDebounceTimer(timer);
    },
    [debounceTimer]
  );

  const getAvatarColour = (firstName: string): string => {
    const firstLetter = firstName.charAt(0).toUpperCase();
    const charCode = firstLetter.charCodeAt(0);
    const index = charCode % AVATAR_COLOURS.length;
    return AVATAR_COLOURS[index];
  };

  const getStatusBadgeStyle = (status: string) => {
    const statusMap: Record<string, string> = {
      Lead: "bg-amber-100 text-amber-800 border border-amber-200",
      Active: "bg-green-100 text-green-800 border border-green-200",
      Customer: "bg-green-100 text-green-800 border border-green-200",
      Inactive: "bg-slate-100 text-slate-800 border border-slate-200",
      Churned: "bg-red-100 text-red-800 border border-red-200",
      "Do Not Contact": "bg-red-100 text-red-800 border border-red-200",
    };
    return statusMap[status] || "bg-slate-100 text-slate-800 border border-slate-200";
  };

  const getStatusLabel = (status: string): string => {
    const labels: Record<string, string> = {
      Lead: "Lead",
      Active: "Active",
      Customer: "Customer",
      Inactive: "Inactive",
      Churned: "Churned",
      "Do Not Contact": "Do Not Contact",
    };
    return labels[status] || status || "—";
  };

  const getPhoneNumber = (contact: Contact): string => {
    return contact.mobile || contact.directPhone || "—";
  };

  return (
    <div>
      <PageHeader
        title="Contacts"
        action={
          <button
            onClick={() => router.push("/contacts/new")}
            className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colours font-medium"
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
              className="inline-flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colours font-medium"
            >
              <Plus className="w-4 h-4" />
              Add Contact
            </button>
          </div>
        ) : (
          <div className="bg-white rounded-lg border border-slate-200 overflow-hidden">
            {/* Table Header */}
            <div className="grid grid-cols-12 gap-4 px-6 py-4 bg-slate-50 border-b border-slate-200 font-medium text-sm text-slate-700">
              <div className="col-span-3">Contact</div>
              <div className="col-span-2">Company</div>
              <div className="col-span-2">Email</div>
              <div className="col-span-1.5">Phone</div>
              <div className="col-span-1.5">Status</div>
              <div className="col-span-1">Decision Maker</div>
            </div>

            {/* Table Body */}
            <div className="divide-y divide-slate-200">
              {contacts.map((contact) => (
                <div
                  key={contact.id}
                  onClick={() => router.push(`/contacts/${contact.id}`)}
                  className="grid grid-cols-12 gap-4 px-6 py-4 hover:bg-slate-50 cursor-pointer transition-colours"
                >
                  {/* Contact Column */}
                  <div className="col-span-3 flex items-center gap-3">
                    <div
                      className={`w-10 h-10 rounded-full ${getAvatarColour(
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
                        <p className="text-xs text-slate-500">{contact.jobTitle}</p>
                      )}
                    </div>
                  </div>

                  {/* Company Column */}
                  <div className="col-span-2">
                    {contact.company ? (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          router.push(`/companies/${contact.company!.id}`);
                        }}
                        className="text-indigo-600 hover:text-indigo-700 font-medium text-sm"
                      >
                        {contact.company.name}
                      </button>
                    ) : (
                      <span className="text-slate-400">—</span>
                    )}
                  </div>

                  {/* Email Column */}
                  <div className="col-span-2 text-sm text-slate-600 truncate">
                    {contact.email || "—"}
                  </div>

                  {/* Phone Column */}
                  <div className="col-span-1.5 text-sm text-slate-600">
                    {getPhoneNumber(contact)}
                  </div>

                  {/* Status Column */}
                  <div className="col-span-1.5">
                    <span
                      className={`inline-block px-2.5 py-1 text-xs font-medium rounded-md border ${getStatusBadgeStyle(
                        contact.status
                      )}`}
                    >
                      {getStatusLabel(contact.status)}
                    </span>
                  </div>

                  {/* Decision Maker Column */}
                  <div className="col-span-1">
                    {contact.isDecisionMaker && (
                      <Star className="w-5 h-5 text-amber-400 fill-amber-400" />
                    )}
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
