"use client";

import { useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import PageHeader from "@/components/page-header";
import {
  Plus, Search, User, Star, UserCheck, Mail, Phone,
  Building2,
} from "lucide-react";

interface Contact {
  id: string;
  firstName: string;
  lastName: string;
  email?: string;
  mobile?: string;
  directPhone?: string;
  jobTitle?: string;
  department?: string;
  linkedIn?: string;
  photoUrl?: string;
  isPrimaryContact?: boolean;
  isDecisionMaker?: boolean;
  status: string;
  company?: { id: string; name: string } | null;
  createdAt: string;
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

  const getGradient = (id: string): string => {
    const code = id.charCodeAt(0) + (id.length > 1 ? id.charCodeAt(1) : 0);
    return AVATAR_GRADIENTS[code % AVATAR_GRADIENTS.length];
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
          <div className="relative max-w-md">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              type="text"
              placeholder="Search contacts..."
              value={searchInput}
              onChange={(e) => handleSearchChange(e.target.value)}
              className="w-full pl-11 pr-4 py-2.5 bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-400 transition-all shadow-sm"
            />
          </div>
          {!loading && contacts.length > 0 && (
            <p className="text-xs text-slate-400 mt-2">{contacts.length} contact{contacts.length !== 1 ? "s" : ""}</p>
          )}
        </div>

        {/* Loading */}
        {loading ? (
          <div className="space-y-2">
            {[...Array(6)].map((_, i) => (
              <div key={i} className="bg-white rounded-xl border border-slate-200 p-4 animate-pulse h-16" />
            ))}
          </div>
        ) : contacts.length === 0 ? (
          <div className="bg-white rounded-xl border border-slate-200 p-16 text-center">
            <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center mx-auto mb-4">
              <User className="w-8 h-8 text-white" />
            </div>
            <h3 className="text-lg font-semibold text-slate-900 mb-2">No contacts yet</h3>
            <p className="text-slate-500 mb-6 text-sm">Add your first contact to get started.</p>
            <button
              onClick={() => router.push("/contacts/new")}
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors font-medium"
            >
              <Plus className="w-4 h-4" />
              Add Contact
            </button>
          </div>
        ) : (
          <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-sm">
            {/* Table header - hidden on small screens */}
            <div className="hidden lg:grid grid-cols-[2.5rem_minmax(0,2fr)_minmax(0,2fr)_minmax(0,2.5fr)_minmax(0,1.5fr)_1.5rem] gap-4 px-5 py-2.5 bg-slate-50 border-b border-slate-200 items-center">
              <div />
              <p className="text-xs font-medium text-slate-500">Name</p>
              <p className="text-xs font-medium text-slate-500">Company</p>
              <p className="text-xs font-medium text-slate-500">Email</p>
              <p className="text-xs font-medium text-slate-500">Phone</p>
              <div />
            </div>

            <div className="divide-y divide-slate-100">
              {contacts.map((contact) => (
                <div
                  key={contact.id}
                  onClick={() => router.push(`/contacts/${contact.id}`)}
                  className="group grid grid-cols-[2.5rem_1fr] md:grid-cols-[2.5rem_minmax(0,2fr)_minmax(0,2fr)] lg:grid-cols-[2.5rem_minmax(0,2fr)_minmax(0,2fr)_minmax(0,2.5fr)_minmax(0,1.5fr)_1.5rem] gap-4 px-5 py-3.5 hover:bg-slate-50 cursor-pointer transition-colors items-center"
                >
                  {/* Avatar */}
                  {contact.photoUrl ? (
                    <img
                      src={contact.photoUrl}
                      alt=""
                      className="w-9 h-9 rounded-full object-cover ring-2 ring-white shadow-sm"
                    />
                  ) : (
                    <div className={`w-9 h-9 rounded-full bg-gradient-to-br ${getGradient(contact.id)} flex items-center justify-center text-white text-xs font-semibold`}>
                      {contact.firstName[0]}{contact.lastName[0]}
                    </div>
                  )}

                  {/* Name + job title */}
                  <div className="min-w-0 overflow-hidden">
                    <div className="flex items-center gap-1.5">
                      <p className="font-semibold text-slate-900 truncate text-sm group-hover:text-indigo-700 transition-colors">
                        {contact.firstName} {contact.lastName}
                      </p>
                      {contact.isDecisionMaker && (
                        <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-500 flex-shrink-0" />
                      )}
                      {contact.isPrimaryContact && (
                        <UserCheck className="w-3.5 h-3.5 text-indigo-500 flex-shrink-0" />
                      )}
                    </div>
                    {contact.jobTitle && (
                      <p className="text-xs text-slate-500 truncate mt-0.5">{contact.jobTitle}</p>
                    )}
                  </div>

                  {/* Company */}
                  <div className="hidden md:block min-w-0 overflow-hidden">
                    {contact.company ? (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          router.push(`/companies/${contact.company!.id}`);
                        }}
                        className="text-xs text-indigo-600 hover:text-indigo-700 font-medium truncate block max-w-full"
                      >
                        {contact.company.name}
                      </button>
                    ) : (
                      <span className="text-xs text-slate-400">—</span>
                    )}
                  </div>

                  {/* Email */}
                  <div className="hidden lg:flex items-center gap-1.5 min-w-0 overflow-hidden">
                    {contact.email ? (
                      <>
                        <Mail className="w-3.5 h-3.5 text-slate-400 flex-shrink-0" />
                        <span className="text-xs text-slate-500 truncate">{contact.email}</span>
                      </>
                    ) : (
                      <>
                        <Mail className="w-3.5 h-3.5 text-red-400 flex-shrink-0" />
                        <span className="text-xs text-red-500 italic truncate">No email</span>
                      </>
                    )}
                  </div>

                  {/* Phone */}
                  <div className="hidden lg:flex items-center gap-1.5 min-w-0 overflow-hidden">
                    {(contact.mobile || contact.directPhone) ? (
                      <>
                        <Phone className="w-3.5 h-3.5 text-slate-400 flex-shrink-0" />
                        <span className="text-xs text-slate-500 truncate">{contact.mobile || contact.directPhone}</span>
                      </>
                    ) : (
                      <>
                        <Phone className="w-3.5 h-3.5 text-red-400 flex-shrink-0" />
                        <span className="text-xs text-red-500 italic truncate">No phone</span>
                      </>
                    )}
                  </div>

                  {/* LinkedIn indicator */}
                  <div className="hidden lg:block">
                    {contact.linkedIn && (
                      <svg viewBox="0 0 24 24" className="w-4 h-4 text-[#0077B5]" fill="currentColor">
                        <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433c-1.144 0-2.063-.926-2.063-2.065 0-1.138.92-2.063 2.063-2.063 1.14 0 2.064.925 2.064 2.063 0 1.139-.925 2.065-2.064 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z" />
                      </svg>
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
