"use client";

import { useEffect, useState } from "react";
import { useRouter, useParams } from "next/navigation";
import PageHeader from "@/components/page-header";
import Badge from "@/components/badge";
import {
  ChevronLeft,
  Mail,
  Phone,
  Briefcase,
  Building2,
  Star,
  UserCheck,
  ExternalLink,
  Globe,
  Activity,
  MessageSquare,
  Calendar,
  Search,
  Edit3,
  Copy,
  ChevronRight,
  Clock,
  TrendingUp,
  Hash,
} from "lucide-react";
import { format, formatDistanceToNow } from "date-fns";
import LinkedInFinder from "@/components/linkedin-finder";

interface Deal {
  id: string;
  title: string;
  value?: number;
  stage: {
    id: string;
    name: string;
  };
}

interface Company {
  id: string;
  name: string;
  industry?: string;
  city?: string;
  website?: string;
  status: string;
  deals?: Deal[];
}

interface ActivityItem {
  id: string;
  type: string;
  subject: string;
  description?: string;
  createdAt: string;
}

interface Note {
  id: string;
  content: string;
  createdAt: string;
  author?: {
    name: string;
  };
}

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
  isPrimaryContact: boolean;
  isDecisionMaker: boolean;
  status: string;
  lastContactedAt?: string;
  createdAt: string;
  company?: Company | null;
  activities?: ActivityItem[];
  notes?: Note[];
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

export default function ContactDetailPage() {
  const router = useRouter();
  const params = useParams();
  const contactId = params.id as string;

  const [contact, setContact] = useState<Contact | null>(null);
  const [relatedContacts, setRelatedContacts] = useState<Contact[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showLinkedInFinder, setShowLinkedInFinder] = useState(false);
  const [copiedField, setCopiedField] = useState<string | null>(null);

  const getGradient = (id: string): string => {
    const code = id.charCodeAt(0) + id.charCodeAt(1);
    return AVATAR_GRADIENTS[code % AVATAR_GRADIENTS.length];
  };

  const copyToClipboard = (text: string, field: string) => {
    navigator.clipboard.writeText(text);
    setCopiedField(field);
    setTimeout(() => setCopiedField(null), 2000);
  };

  const handleLinkedInSelect = async (url: string) => {
    if (!contact) return;
    try {
      const res = await fetch(`/api/contacts/${contactId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ linkedIn: url }),
      });
      if (res.ok) {
        setContact({ ...contact, linkedIn: url });
        setShowLinkedInFinder(false);
      }
    } catch (err) {
      console.error("Failed to save LinkedIn URL:", err);
    }
  };

  useEffect(() => {
    const fetchContact = async () => {
      try {
        const res = await fetch(`/api/contacts/${contactId}`);
        if (!res.ok) throw new Error("Failed to fetch contact");
        const data = await res.json();
        setContact(data);

        if (data.company && data.company.id) {
          const companyRes = await fetch(`/api/companies/${data.company.id}`);
          if (companyRes.ok) {
            const companyData = await companyRes.json();
            const related = (companyData.contacts || []).filter(
              (c: Contact) => c.id !== contactId
            );
            setRelatedContacts(related);
          }
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : "An error occurred");
      } finally {
        setLoading(false);
      }
    };

    fetchContact();
  }, [contactId]);

  const getStatusVariant = (
    status: string
  ): "success" | "warning" | "error" | "info" | "neutral" => {
    const variants: Record<string, "success" | "warning" | "error" | "info" | "neutral"> = {
      ACTIVE: "success",
      INACTIVE: "neutral",
      LEAD: "warning",
      CUSTOMER: "success",
      CHURNED: "error",
      DO_NOT_CONTACT: "error",
    };
    return variants[status] || "neutral";
  };

  const getActivityIcon = (type: string) => {
    const iconMap: Record<string, { icon: React.ReactNode; bg: string; fg: string }> = {
      CALL: { icon: <Phone className="w-3.5 h-3.5" />, bg: "bg-green-100", fg: "text-green-600" },
      EMAIL: { icon: <Mail className="w-3.5 h-3.5" />, bg: "bg-blue-100", fg: "text-blue-600" },
      MEETING: { icon: <Calendar className="w-3.5 h-3.5" />, bg: "bg-purple-100", fg: "text-purple-600" },
      NOTE: { icon: <MessageSquare className="w-3.5 h-3.5" />, bg: "bg-amber-100", fg: "text-amber-600" },
      TASK: { icon: <Activity className="w-3.5 h-3.5" />, bg: "bg-indigo-100", fg: "text-indigo-600" },
      FOLLOW_UP: { icon: <Calendar className="w-3.5 h-3.5" />, bg: "bg-rose-100", fg: "text-rose-600" },
    };
    return iconMap[type] || { icon: <Activity className="w-3.5 h-3.5" />, bg: "bg-slate-100", fg: "text-slate-600" };
  };

  const getDealStageColor = (stageName: string): string => {
    const name = stageName.toLowerCase();
    if (name.includes("won") || name.includes("closed")) return "bg-green-100 text-green-700";
    if (name.includes("lost")) return "bg-red-100 text-red-700";
    if (name.includes("negotiat") || name.includes("proposal")) return "bg-purple-100 text-purple-700";
    if (name.includes("demo") || name.includes("discovery")) return "bg-blue-100 text-blue-700";
    if (name.includes("qualif")) return "bg-amber-100 text-amber-700";
    return "bg-indigo-100 text-indigo-700";
  };

  if (loading) {
    return (
      <div className="p-8">
        {/* Skeleton hero */}
        <div className="bg-white rounded-2xl border border-slate-200 p-8 mb-6 animate-pulse">
          <div className="flex items-center gap-6">
            <div className="w-20 h-20 rounded-2xl bg-slate-200" />
            <div className="flex-1">
              <div className="h-7 bg-slate-200 rounded w-48 mb-3" />
              <div className="h-4 bg-slate-100 rounded w-32 mb-2" />
              <div className="h-4 bg-slate-100 rounded w-24" />
            </div>
          </div>
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-4">
            {[...Array(3)].map((_, i) => (
              <div key={i} className="h-40 bg-white rounded-2xl border border-slate-200 animate-pulse" />
            ))}
          </div>
          <div className="space-y-4">
            {[...Array(2)].map((_, i) => (
              <div key={i} className="h-48 bg-white rounded-2xl border border-slate-200 animate-pulse" />
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (error || !contact) {
    return (
      <div className="p-8">
        <div className="bg-red-50 border border-red-200 rounded-2xl p-6 text-red-800 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-red-100 flex items-center justify-center flex-shrink-0">
            <Activity className="w-5 h-5 text-red-500" />
          </div>
          <div>
            <p className="font-semibold">Something went wrong</p>
            <p className="text-sm text-red-600">{error || "Contact not found"}</p>
          </div>
        </div>
      </div>
    );
  }

  const gradient = getGradient(contact.id);

  return (
    <div>
      <PageHeader title={`${contact.firstName} ${contact.lastName}`} />

      <div className="p-8">
        {/* Back button */}
        <button
          onClick={() => router.back()}
          className="flex items-center gap-1.5 text-sm text-slate-500 hover:text-indigo-600 mb-6 transition-colors"
        >
          <ChevronLeft className="w-4 h-4" />
          Back to Contacts
        </button>

        {/* ═══════ Hero Card ═══════ */}
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden mb-6 shadow-sm">
          {/* Gradient banner */}
          <div className={`h-2 bg-gradient-to-r ${gradient}`} />

          <div className="p-6 sm:p-8">
            <div className="flex flex-col sm:flex-row items-start gap-5">
              {/* Avatar */}
              {contact.photoUrl ? (
                <img
                  src={contact.photoUrl}
                  alt=""
                  className="w-20 h-20 rounded-2xl object-cover flex-shrink-0 ring-4 ring-white shadow-md"
                  onError={(e) => {
                    const target = e.currentTarget;
                    target.style.display = "none";
                    const fallback = target.nextElementSibling as HTMLElement;
                    if (fallback) fallback.style.display = "flex";
                  }}
                />
              ) : null}
              <div
                className={`w-20 h-20 rounded-2xl bg-gradient-to-br ${gradient} flex items-center justify-center text-white text-2xl font-bold flex-shrink-0 shadow-md`}
                style={{ display: contact.photoUrl ? "none" : "flex" }}
              >
                {contact.firstName[0]}{contact.lastName[0]}
              </div>

              {/* Name & role */}
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-3 flex-wrap">
                  <h1 className="text-2xl font-bold text-slate-900">
                    {contact.firstName} {contact.lastName}
                  </h1>
                  {contact.isPrimaryContact && (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-indigo-50 text-indigo-700 rounded-lg text-xs font-semibold">
                      <UserCheck className="w-3.5 h-3.5" />
                      Primary
                    </span>
                  )}
                  {contact.isDecisionMaker && (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-amber-50 text-amber-700 rounded-lg text-xs font-semibold">
                      <Star className="w-3.5 h-3.5 fill-amber-500" />
                      Decision Maker
                    </span>
                  )}
                </div>

                {contact.jobTitle && (
                  <p className="text-slate-600 mt-1 text-[15px]">
                    {contact.jobTitle}
                    {contact.department && (
                      <span className="text-slate-400"> &middot; {contact.department}</span>
                    )}
                  </p>
                )}

                {/* Quick action pills */}
                <div className="flex items-center gap-2 mt-4 flex-wrap">
                  {contact.email && (
                    <a
                      href={`mailto:${contact.email}`}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 hover:bg-indigo-50 hover:text-indigo-700 text-slate-700 rounded-lg text-xs font-medium transition-colors"
                    >
                      <Mail className="w-3.5 h-3.5" />
                      Email
                    </a>
                  )}
                  {contact.mobile && (
                    <a
                      href={`tel:${contact.mobile}`}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 hover:bg-green-50 hover:text-green-700 text-slate-700 rounded-lg text-xs font-medium transition-colors"
                    >
                      <Phone className="w-3.5 h-3.5" />
                      Call
                    </a>
                  )}
                  {contact.linkedIn ? (
                    <a
                      href={contact.linkedIn}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#0077B5]/10 hover:bg-[#0077B5]/20 text-[#0077B5] rounded-lg text-xs font-medium transition-colors"
                    >
                      <svg viewBox="0 0 24 24" className="w-3.5 h-3.5" fill="currentColor">
                        <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433c-1.144 0-2.063-.926-2.063-2.065 0-1.138.92-2.063 2.063-2.063 1.14 0 2.064.925 2.064 2.063 0 1.139-.925 2.065-2.064 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z" />
                      </svg>
                      LinkedIn
                    </a>
                  ) : (
                    <button
                      onClick={() => setShowLinkedInFinder(true)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 hover:bg-[#0077B5]/10 hover:text-[#0077B5] text-slate-500 rounded-lg text-xs font-medium transition-colors"
                    >
                      <Search className="w-3.5 h-3.5" />
                      Find LinkedIn
                    </button>
                  )}
                  <button
                    onClick={() => router.push(`/contacts/${contactId}/edit`)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-medium transition-colors"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    Edit
                  </button>
                </div>
              </div>

              {/* Status badge - top right */}
              <div className="flex-shrink-0">
                <Badge variant={getStatusVariant(contact.status)}>
                  {contact.status.replace(/_/g, " ")}
                </Badge>
              </div>
            </div>
          </div>
        </div>

        {/* ═══════ Main Content Grid ═══════ */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

          {/* ── Left Column (2/3) ── */}
          <div className="lg:col-span-2 space-y-6">

            {/* Contact Details Card */}
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-100">
                <h2 className="text-sm font-semibold text-slate-900 uppercase tracking-wider">Contact Details</h2>
              </div>
              <div className="p-6">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                  {contact.email && (
                    <div className="group flex items-start gap-3">
                      <div className="w-9 h-9 rounded-xl bg-blue-50 flex items-center justify-center flex-shrink-0 mt-0.5">
                        <Mail className="w-4 h-4 text-blue-500" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-xs text-slate-400 font-medium mb-0.5">Email</p>
                        <div className="flex items-center gap-2">
                          <a href={`mailto:${contact.email}`} className="text-sm text-slate-900 hover:text-indigo-600 truncate transition-colors">
                            {contact.email}
                          </a>
                          <button
                            onClick={() => copyToClipboard(contact.email!, "email")}
                            className="opacity-0 group-hover:opacity-100 transition-opacity"
                            title="Copy email"
                          >
                            <Copy className={`w-3.5 h-3.5 ${copiedField === "email" ? "text-green-500" : "text-slate-400 hover:text-slate-600"}`} />
                          </button>
                        </div>
                      </div>
                    </div>
                  )}

                  {contact.mobile && (
                    <div className="group flex items-start gap-3">
                      <div className="w-9 h-9 rounded-xl bg-green-50 flex items-center justify-center flex-shrink-0 mt-0.5">
                        <Phone className="w-4 h-4 text-green-500" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-xs text-slate-400 font-medium mb-0.5">Mobile</p>
                        <div className="flex items-center gap-2">
                          <a href={`tel:${contact.mobile}`} className="text-sm text-slate-900 hover:text-indigo-600 transition-colors">
                            {contact.mobile}
                          </a>
                          <button
                            onClick={() => copyToClipboard(contact.mobile!, "mobile")}
                            className="opacity-0 group-hover:opacity-100 transition-opacity"
                            title="Copy mobile"
                          >
                            <Copy className={`w-3.5 h-3.5 ${copiedField === "mobile" ? "text-green-500" : "text-slate-400 hover:text-slate-600"}`} />
                          </button>
                        </div>
                      </div>
                    </div>
                  )}

                  {contact.directPhone && (
                    <div className="group flex items-start gap-3">
                      <div className="w-9 h-9 rounded-xl bg-teal-50 flex items-center justify-center flex-shrink-0 mt-0.5">
                        <Phone className="w-4 h-4 text-teal-500" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-xs text-slate-400 font-medium mb-0.5">Direct Phone</p>
                        <div className="flex items-center gap-2">
                          <a href={`tel:${contact.directPhone}`} className="text-sm text-slate-900 hover:text-indigo-600 transition-colors">
                            {contact.directPhone}
                          </a>
                          <button
                            onClick={() => copyToClipboard(contact.directPhone!, "directPhone")}
                            className="opacity-0 group-hover:opacity-100 transition-opacity"
                            title="Copy phone"
                          >
                            <Copy className={`w-3.5 h-3.5 ${copiedField === "directPhone" ? "text-green-500" : "text-slate-400 hover:text-slate-600"}`} />
                          </button>
                        </div>
                      </div>
                    </div>
                  )}

                  {contact.linkedIn && (
                    <div className="flex items-start gap-3">
                      <div className="w-9 h-9 rounded-xl bg-[#0077B5]/10 flex items-center justify-center flex-shrink-0 mt-0.5">
                        <svg viewBox="0 0 24 24" className="w-4 h-4 text-[#0077B5]" fill="currentColor">
                          <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433c-1.144 0-2.063-.926-2.063-2.065 0-1.138.92-2.063 2.063-2.063 1.14 0 2.064.925 2.064 2.063 0 1.139-.925 2.065-2.064 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z" />
                        </svg>
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-xs text-slate-400 font-medium mb-0.5">LinkedIn</p>
                        <a
                          href={contact.linkedIn}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-sm text-[#0077B5] hover:text-[#005f94] flex items-center gap-1.5 transition-colors"
                        >
                          View Profile
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      </div>
                    </div>
                  )}

                  {contact.department && (
                    <div className="flex items-start gap-3">
                      <div className="w-9 h-9 rounded-xl bg-violet-50 flex items-center justify-center flex-shrink-0 mt-0.5">
                        <Briefcase className="w-4 h-4 text-violet-500" />
                      </div>
                      <div>
                        <p className="text-xs text-slate-400 font-medium mb-0.5">Department</p>
                        <p className="text-sm text-slate-900">{contact.department}</p>
                      </div>
                    </div>
                  )}

                  <div className="flex items-start gap-3">
                    <div className="w-9 h-9 rounded-xl bg-slate-50 flex items-center justify-center flex-shrink-0 mt-0.5">
                      <Clock className="w-4 h-4 text-slate-400" />
                    </div>
                    <div>
                      <p className="text-xs text-slate-400 font-medium mb-0.5">Last Contacted</p>
                      <p className="text-sm text-slate-900">
                        {contact.lastContactedAt
                          ? formatDistanceToNow(new Date(contact.lastContactedAt), { addSuffix: true })
                          : "Never"}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Company Card */}
            {contact.company && (
              <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
                <div className="px-6 py-4 border-b border-slate-100">
                  <h2 className="text-sm font-semibold text-slate-900 uppercase tracking-wider">Company</h2>
                </div>
                <div className="p-6">
                  <button
                    onClick={() => router.push(`/companies/${contact.company!.id}`)}
                    className="group w-full text-left flex items-center gap-4 p-4 rounded-xl border border-slate-200 hover:border-indigo-200 hover:bg-indigo-50/50 transition-all"
                  >
                    <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center text-white font-bold text-lg flex-shrink-0 shadow-sm">
                      {contact.company.name[0]}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-semibold text-slate-900 group-hover:text-indigo-700 transition-colors">
                        {contact.company.name}
                      </p>
                      <div className="flex items-center gap-2 mt-1 text-xs text-slate-500">
                        {contact.company.industry && <span>{contact.company.industry}</span>}
                        {contact.company.industry && contact.company.city && <span>&middot;</span>}
                        {contact.company.city && <span>{contact.company.city}</span>}
                      </div>
                    </div>
                    <ChevronRight className="w-5 h-5 text-slate-300 group-hover:text-indigo-400 transition-colors flex-shrink-0" />
                  </button>
                </div>
              </div>
            )}

            {/* Activity Timeline */}
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-100">
                <h2 className="text-sm font-semibold text-slate-900 uppercase tracking-wider">Activity Timeline</h2>
              </div>
              <div className="p-6">
                {contact.activities && contact.activities.length > 0 ? (
                  <div className="relative">
                    {/* Timeline line */}
                    <div className="absolute left-[18px] top-3 bottom-3 w-px bg-slate-200" />

                    <div className="space-y-5">
                      {contact.activities.map((activity) => {
                        const actStyle = getActivityIcon(activity.type);
                        return (
                          <div key={activity.id} className="flex gap-4 relative">
                            <div className={`w-9 h-9 rounded-xl ${actStyle.bg} flex items-center justify-center ${actStyle.fg} flex-shrink-0 z-10`}>
                              {actStyle.icon}
                            </div>
                            <div className="flex-1 min-w-0 pt-1">
                              <div className="flex items-center justify-between gap-2">
                                <p className="font-medium text-slate-900 text-sm truncate">
                                  {activity.subject}
                                </p>
                                <span className="text-xs text-slate-400 flex-shrink-0">
                                  {format(new Date(activity.createdAt), "d MMM yyyy")}
                                </span>
                              </div>
                              {activity.description && (
                                <p className="text-sm text-slate-500 mt-0.5 line-clamp-2">
                                  {activity.description}
                                </p>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ) : (
                  <div className="text-center py-10">
                    <div className="w-12 h-12 rounded-2xl bg-slate-100 flex items-center justify-center mx-auto mb-3">
                      <Activity className="w-5 h-5 text-slate-400" />
                    </div>
                    <p className="text-sm text-slate-500">No activity recorded yet</p>
                  </div>
                )}
              </div>
            </div>

            {/* Notes */}
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-100">
                <h2 className="text-sm font-semibold text-slate-900 uppercase tracking-wider">Notes</h2>
              </div>
              <div className="p-6">
                {contact.notes && contact.notes.length > 0 ? (
                  <div className="space-y-4">
                    {contact.notes.map((note) => (
                      <div
                        key={note.id}
                        className="p-4 rounded-xl bg-slate-50 border border-slate-100"
                      >
                        <div className="flex items-center justify-between mb-2">
                          <p className="text-xs font-semibold text-slate-700">
                            {note.author?.name || "Unknown"}
                          </p>
                          <p className="text-xs text-slate-400">
                            {format(new Date(note.createdAt), "d MMM yyyy")}
                          </p>
                        </div>
                        <p className="text-sm text-slate-700 leading-relaxed">{note.content}</p>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-10">
                    <div className="w-12 h-12 rounded-2xl bg-slate-100 flex items-center justify-center mx-auto mb-3">
                      <MessageSquare className="w-5 h-5 text-slate-400" />
                    </div>
                    <p className="text-sm text-slate-500">No notes yet</p>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* ── Right Column (1/3) ── */}
          <div className="space-y-6">

            {/* Quick Stats */}
            <div className="grid grid-cols-2 gap-3">
              <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm text-center">
                <p className="text-2xl font-bold text-slate-900">{contact.company?.deals?.length || 0}</p>
                <p className="text-xs text-slate-500 mt-0.5">Company Deals</p>
              </div>
              <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm text-center">
                <p className="text-2xl font-bold text-slate-900">{contact.activities?.length || 0}</p>
                <p className="text-xs text-slate-500 mt-0.5">Activities</p>
              </div>
            </div>

            {/* Company Deals Panel */}
            {contact.company && (
              <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
                <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-slate-900 uppercase tracking-wider">{contact.company.name} Deals</h3>
                  {contact.company.deals && contact.company.deals.length > 0 && (
                    <span className="text-xs font-semibold text-indigo-600 bg-indigo-50 px-2 py-0.5 rounded-md">
                      {contact.company.deals.length}
                    </span>
                  )}
                </div>
                <div className="p-4">
                  {contact.company.deals && contact.company.deals.length > 0 ? (
                    <div className="space-y-2.5">
                      {contact.company.deals.map((deal) => (
                        <button
                          key={deal.id}
                          onClick={() => router.push(`/deals/${deal.id}`)}
                          className="group w-full text-left p-3 rounded-xl hover:bg-slate-50 transition-all border border-transparent hover:border-slate-200"
                        >
                          <p className="font-medium text-sm text-slate-900 truncate group-hover:text-indigo-700 transition-colors mb-2">
                            {deal.title}
                          </p>
                          <div className="flex items-center justify-between gap-2">
                            <span className={`inline-flex items-center px-2 py-0.5 rounded-md text-xs font-medium ${getDealStageColor(deal.stage.name)}`}>
                              {deal.stage.name}
                            </span>
                            {deal.value && (
                              <span className="text-sm font-semibold text-slate-700">
                                £{parseFloat(deal.value.toString()).toLocaleString('en-GB', {
                                  minimumFractionDigits: 0,
                                  maximumFractionDigits: 0,
                                })}
                              </span>
                            )}
                          </div>
                        </button>
                      ))}
                    </div>
                  ) : (
                    <div className="text-center py-8">
                      <div className="w-10 h-10 rounded-xl bg-slate-100 flex items-center justify-center mx-auto mb-2">
                        <TrendingUp className="w-4 h-4 text-slate-400" />
                      </div>
                      <p className="text-xs text-slate-500">No deals yet</p>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Related Contacts */}
            {contact.company && relatedContacts.length > 0 && (
              <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
                <div className="px-5 py-4 border-b border-slate-100">
                  <h3 className="text-sm font-semibold text-slate-900 uppercase tracking-wider">
                    Also at {contact.company.name}
                  </h3>
                </div>
                <div className="p-4">
                  <div className="space-y-1.5">
                    {relatedContacts.map((rel) => (
                      <button
                        key={rel.id}
                        onClick={() => router.push(`/contacts/${rel.id}`)}
                        className="group w-full text-left flex items-center gap-3 p-2.5 rounded-xl hover:bg-slate-50 transition-all"
                      >
                        <div className={`w-8 h-8 rounded-lg bg-gradient-to-br ${getGradient(rel.id)} flex items-center justify-center text-white text-xs font-semibold flex-shrink-0`}>
                          {rel.firstName[0]}{rel.lastName[0]}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-1.5">
                            <p className="text-sm font-medium text-slate-900 truncate group-hover:text-indigo-700 transition-colors">
                              {rel.firstName} {rel.lastName}
                            </p>
                            {rel.isDecisionMaker && (
                              <Star className="w-3 h-3 text-amber-500 fill-amber-500 flex-shrink-0" />
                            )}
                          </div>
                          {rel.jobTitle && (
                            <p className="text-xs text-slate-500 truncate">{rel.jobTitle}</p>
                          )}
                        </div>
                        <ChevronRight className="w-4 h-4 text-slate-300 group-hover:text-indigo-400 transition-colors flex-shrink-0" />
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* Metadata */}
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5">
              <p className="text-xs text-slate-400">
                Created {format(new Date(contact.createdAt), "d MMM yyyy")}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* LinkedIn Finder Panel */}
      <LinkedInFinder
        open={showLinkedInFinder}
        onClose={() => setShowLinkedInFinder(false)}
        onSelect={handleLinkedInSelect}
        firstName={contact.firstName}
        lastName={contact.lastName}
        company={contact.company?.name}
        jobTitle={contact.jobTitle}
        currentLinkedIn={contact.linkedIn}
      />
    </div>
  );
}
