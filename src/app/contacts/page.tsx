"use client";

import { useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import PageHeader from "@/components/page-header";
import {
  Plus, Search, User, Star, UserCheck, Mail, Phone,
  Building2, ChevronRight, Briefcase,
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
    const code = id.charCodeAt(0) + id.charCodeAt(1);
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
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {[...Array(6)].map((_, i) => (
              <div key={i} className="bg-white rounded-xl border border-slate-200 p-5 animate-pulse">
                <div className="flex items-center gap-4 mb-4">
                  <div className="w-12 h-12 rounded-full bg-slate-200" />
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
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {contacts.map((contact) => (
              <div
                key={contact.id}
                onClick={() => router.push(`/contacts/${contact.id}`)}
                className="group bg-white rounded-xl border border-slate-200 hover:border-indigo-200 hover:shadow-lg hover:shadow-indigo-500/5 transition-all duration-200 cursor-pointer overflow-hidden"
              >
                {/* Card top accent */}
                <div className={`h-1 bg-gradient-to-r ${getGradient(contact.id)}`} />

                <div className="p-5">
                  {/* Header row */}
                  <div className="flex items-start gap-3.5 mb-4">
                    {/* Avatar */}
                    {contact.photoUrl ? (
                      <img
                        src={contact.photoUrl}
                        alt=""
                        className="w-11 h-11 rounded-full object-cover flex-shrink-0 ring-2 ring-white shadow-sm"
                      />
                    ) : (
                      <div className={`w-11 h-11 rounded-full bg-gradient-to-br ${getGradient(contact.id)} flex items-center justify-center text-white text-sm font-semibold flex-shrink-0 shadow-sm`}>
                        {contact.firstName[0]}{contact.lastName[0]}
                      </div>
                    )}

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <h3 className="font-semibold text-slate-900 truncate text-[15px] group-hover:text-indigo-700 transition-colors">
                          {contact.firstName} {contact.lastName}
                        </h3>
                        {contact.isDecisionMaker && (
                          <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-500 flex-shrink-0" />
                        )}
                        {contact.isPrimaryContact && (
                          <UserCheck className="w-3.5 h-3.5 text-indigo-500 flex-shrink-0" />
                        )}
                      </div>
                      {contact.jobTitle && (
                        <p className="text-xs text-slate-500 truncate mt-0.5">
                          {contact.jobTitle}
                        </p>
                      )}
                    </div>

                    <ChevronRight className="w-4 h-4 text-slate-300 group-hover:text-indigo-400 transition-colors flex-shrink-0 mt-1" />
                  </div>

                  {/* Info rows */}
                  <div className="space-y-2">
                    {contact.company && (
                      <div className="flex items-center gap-2.5 text-xs">
                        <Building2 className="w-3.5 h-3.5 text-slate-400 flex-shrink-0" />
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            router.push(`/companies/${contact.company!.id}`);
                          }}
                          className="text-indigo-600 hover:text-indigo-700 font-medium truncate"
                        >
                          {contact.company.name}
                        </button>
                      </div>
                    )}

                    {contact.email && (
                      <div className="flex items-center gap-2.5 text-xs text-slate-500">
                        <Mail className="w-3.5 h-3.5 text-slate-400 flex-shrink-0" />
                        <span className="truncate">{contact.email}</span>
                      </div>
                    )}

                    {(contact.mobile || contact.directPhone) && (
                      <div className="flex items-center gap-2.5 text-xs text-slate-500">
                        <Phone className="w-3.5 h-3.5 text-slate-400 flex-shrink-0" />
                        <span>{contact.mobile || contact.directPhone}</span>
                      </div>
                    )}

                    {contact.department && !contact.company && (
                      <div className="flex items-center gap-2.5 text-xs text-slate-500">
                        <Briefcase className="w-3.5 h-3.5 text-slate-400 flex-shrink-0" />
                        <span>{contact.department}</span>
                      </div>
                    )}
                  </div>

                  {/* LinkedIn indicator */}
                  {contact.linkedIn && (
                    <div className="mt-3 pt-3 border-t border-slate-100">
                      <div className="flex items-center gap-1.5">
                        <svg viewBox="0 0 24 24" className="w-3 h-3 text-[#0077B5]" fill="currentColor">
                          <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433c-1.144 0-2.063-.926-2.063-2.065 0-1.138.92-2.063 2.063-2.063 1.14 0 2.064.925 2.064 2.063 0 1.139-.925 2.065-2.064 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z" />
                        </svg>
                        <span className="text-[10px] text-[#0077B5] font-medium">Connected</span>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
