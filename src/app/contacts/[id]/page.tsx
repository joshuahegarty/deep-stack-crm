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
} from "lucide-react";
import { format } from "date-fns";
import LinkedInFinder from "@/components/linkedin-finder";

interface Company {
  id: string;
  name: string;
  industry?: string;
  city?: string;
  website?: string;
  status: string;
}

interface Deal {
  id: string;
  title: string;
  value?: number;
  stage: {
    id: string;
    name: string;
  };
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
  deals?: Deal[];
  activities?: ActivityItem[];
  notes?: Note[];
}

export default function ContactDetailPage() {
  const router = useRouter();
  const params = useParams();
  const contactId = params.id as string;

  const [contact, setContact] = useState<Contact | null>(null);
  const [relatedContacts, setRelatedContacts] = useState<Contact[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showLinkedInFinder, setShowLinkedInFinder] = useState(false);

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

        // Fetch related contacts if company exists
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
    const iconMap: Record<string, React.ReactNode> = {
      CALL: <Phone className="w-4 h-4" />,
      EMAIL: <Mail className="w-4 h-4" />,
      MEETING: <Calendar className="w-4 h-4" />,
      NOTE: <MessageSquare className="w-4 h-4" />,
      TASK: <Activity className="w-4 h-4" />,
      FOLLOW_UP: <Calendar className="w-4 h-4" />,
    };
    return iconMap[type] || <Activity className="w-4 h-4" />;
  };

  const getAvatarColor = (id: string) => {
    const colors = [
      "bg-indigo-500",
      "bg-purple-500",
      "bg-pink-500",
      "bg-red-500",
      "bg-orange-500",
      "bg-yellow-500",
      "bg-green-500",
      "bg-teal-500",
      "bg-blue-500",
    ];
    const index = id.charCodeAt(0) % colors.length;
    return colors[index];
  };

  const getInitials = (firstName: string, lastName: string) => {
    return `${firstName[0]}${lastName[0]}`.toUpperCase();
  };

  if (loading) {
    return (
      <div className="p-8">
        <div className="h-12 bg-slate-200 rounded animate-pulse mb-6" />
        <div className="space-y-4">
          {[...Array(5)].map((_, i) => (
            <div key={i} className="h-32 bg-slate-200 rounded animate-pulse" />
          ))}
        </div>
      </div>
    );
  }

  if (error || !contact) {
    return (
      <div className="p-8">
        <div className="bg-red-50 border border-red-200 rounded-lg p-4 text-red-800">
          {error || "Contact not found"}
        </div>
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        title={`${contact.firstName} ${contact.lastName}`}
      />

      <div className="p-8">
        <button
          onClick={() => router.back()}
          className="flex items-center gap-2 text-indigo-600 hover:text-indigo-700 mb-6 font-medium"
        >
          <ChevronLeft className="w-4 h-4" />
          Back
        </button>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Left Column (2/3 width) */}
          <div className="lg:col-span-2 space-y-6">
            {/* Contact Header Card */}
            <div className="bg-white rounded-lg border border-slate-200 p-8">
              <div className="flex items-start gap-6 mb-6">
                {contact.photoUrl ? (
                  <img
                    src={contact.photoUrl}
                    alt={`${contact.firstName} ${contact.lastName}`}
                    className="w-16 h-16 rounded-full object-cover flex-shrink-0 border-2 border-slate-200"
                    onError={(e) => {
                      // Fall back to initials on image load failure
                      const target = e.currentTarget;
                      target.style.display = "none";
                      const fallback = target.nextElementSibling as HTMLElement;
                      if (fallback) fallback.style.display = "flex";
                    }}
                  />
                ) : null}
                <div
                  className={`${getAvatarColor(contact.id)} w-16 h-16 rounded-full flex items-center justify-center text-white text-2xl font-semibold flex-shrink-0`}
                  style={{ display: contact.photoUrl ? "none" : "flex" }}
                >
                  {getInitials(contact.firstName, contact.lastName)}
                </div>
                <div className="flex-1">
                  <h1 className="text-3xl font-bold text-slate-900">
                    {contact.firstName} {contact.lastName}
                  </h1>
                  {contact.jobTitle && (
                    <p className="text-slate-600 mt-1">
                      {contact.jobTitle}
                      {contact.department && ` • ${contact.department}`}
                    </p>
                  )}
                  <div className="flex items-center gap-3 mt-3 flex-wrap">
                    {contact.isPrimaryContact && (
                      <span className="inline-flex items-center gap-1 px-3 py-1 bg-indigo-50 text-indigo-700 rounded-full text-sm font-medium">
                        <UserCheck className="w-4 h-4" />
                        Primary Contact
                      </span>
                    )}
                    {contact.isDecisionMaker && (
                      <span className="inline-flex items-center gap-1 px-3 py-1 bg-yellow-50 text-yellow-700 rounded-full text-sm font-medium">
                        <Star className="w-4 h-4 fill-yellow-500" />
                        Decision Maker
                      </span>
                    )}
                    <button
                      onClick={() => setShowLinkedInFinder(true)}
                      className="inline-flex items-center gap-1.5 px-3 py-1 bg-[#0077B5]/10 text-[#0077B5] hover:bg-[#0077B5]/20 rounded-full text-sm font-medium transition-colors"
                    >
                      <Search className="w-3.5 h-3.5" />
                      {contact.linkedIn ? "Update LinkedIn" : "Find on LinkedIn"}
                    </button>
                  </div>
                </div>
              </div>

              <div className="space-y-4 border-t border-slate-200 pt-6">
                {contact.email && (
                  <div className="flex items-center gap-3">
                    <Mail className="w-5 h-5 text-slate-400 flex-shrink-0" />
                    <a
                      href={`mailto:${contact.email}`}
                      className="text-indigo-600 hover:text-indigo-700 break-all"
                    >
                      {contact.email}
                    </a>
                  </div>
                )}
                {contact.mobile && (
                  <div className="flex items-center gap-3">
                    <Phone className="w-5 h-5 text-slate-400 flex-shrink-0" />
                    <a
                      href={`tel:${contact.mobile}`}
                      className="text-slate-900 hover:text-indigo-600"
                    >
                      {contact.mobile}
                    </a>
                  </div>
                )}
                {contact.directPhone && (
                  <div className="flex items-center gap-3">
                    <Phone className="w-5 h-5 text-slate-400 flex-shrink-0" />
                    <a
                      href={`tel:${contact.directPhone}`}
                      className="text-slate-900 hover:text-indigo-600"
                    >
                      {contact.directPhone}
                    </a>
                  </div>
                )}
                {contact.linkedIn && (
                  <div className="flex items-center gap-3">
                    <ExternalLink className="w-5 h-5 text-slate-400 flex-shrink-0" />
                    <a
                      href={contact.linkedIn}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-indigo-600 hover:text-indigo-700"
                    >
                      LinkedIn
                    </a>
                  </div>
                )}
              </div>
            </div>

            {/* Company Link Card */}
            {contact.company ? (
              <div className="bg-white rounded-lg border border-slate-200 p-8">
                <h2 className="text-lg font-semibold text-slate-900 mb-4">
                  Company
                </h2>
                <button
                  onClick={() => router.push(`/companies/${contact.company!.id}`)}
                  className="w-full text-left p-4 rounded-lg border border-slate-200 hover:border-indigo-300 hover:bg-indigo-50 transition-colors mb-4"
                >
                  <p className="text-lg font-semibold text-indigo-600 hover:text-indigo-700">
                    {contact.company.name}
                  </p>
                  {contact.company.industry && (
                    <p className="text-sm text-slate-600 mt-1">
                      {contact.company.industry}
                    </p>
                  )}
                  {contact.company.city && (
                    <p className="text-sm text-slate-600">{contact.company.city}</p>
                  )}
                  <div className="mt-2">
                    <Badge variant={getStatusVariant(contact.company.status)}>
                      {contact.company.status.replace(/_/g, " ")}
                    </Badge>
                  </div>
                </button>
                <button
                  onClick={() => router.push(`/companies/${contact.company!.id}`)}
                  className="w-full py-2 px-4 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg font-medium transition-colors"
                >
                  View Company
                </button>
              </div>
            ) : (
              <div className="bg-white rounded-lg border border-slate-200 p-8">
                <h2 className="text-lg font-semibold text-slate-900 mb-4">
                  Company
                </h2>
                <p className="text-slate-600 py-6 text-center">
                  No company linked
                </p>
                <button
                  disabled
                  className="w-full py-2 px-4 bg-slate-200 text-slate-400 rounded-lg font-medium cursor-not-allowed"
                >
                  Link Company
                </button>
              </div>
            )}

            {/* Activity Timeline Card */}
            <div className="bg-white rounded-lg border border-slate-200 p-8">
              <h2 className="text-lg font-semibold text-slate-900 mb-6">
                Activity
              </h2>

              {contact.activities && contact.activities.length > 0 ? (
                <div className="space-y-4">
                  {contact.activities.map((activity) => (
                    <div
                      key={activity.id}
                      className="flex gap-4 pb-4 border-b border-slate-200 last:border-b-0 last:pb-0"
                    >
                      <div className="flex-shrink-0 w-6 h-6 rounded-full bg-indigo-100 flex items-center justify-center text-indigo-600">
                        {getActivityIcon(activity.type)}
                      </div>
                      <div className="flex-1">
                        <p className="font-medium text-slate-900">
                          {activity.subject}
                        </p>
                        {activity.description && (
                          <p className="text-sm text-slate-600 mt-1">
                            {activity.description}
                          </p>
                        )}
                        <p className="text-xs text-slate-500 mt-2">
                          {format(new Date(activity.createdAt), "d MMM yyyy")}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-slate-600 text-center py-8">
                  No activity recorded yet
                </p>
              )}
            </div>

            {/* Notes Card */}
            <div className="bg-white rounded-lg border border-slate-200 p-8">
              <h2 className="text-lg font-semibold text-slate-900 mb-6">
                Notes
              </h2>

              {contact.notes && contact.notes.length > 0 ? (
                <div className="space-y-6">
                  {contact.notes.map((note) => (
                    <div
                      key={note.id}
                      className="pb-6 border-b border-slate-200 last:border-b-0 last:pb-0"
                    >
                      <div className="flex items-center justify-between mb-2">
                        <p className="font-medium text-slate-900">
                          {note.author?.name || "Unknown"}
                        </p>
                        <p className="text-xs text-slate-500">
                          {format(new Date(note.createdAt), "d MMM yyyy")}
                        </p>
                      </div>
                      <p className="text-slate-700">{note.content}</p>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-slate-600 text-center py-8">No notes yet</p>
              )}
            </div>
          </div>

          {/* Right Column (1/3 width) */}
          <div className="space-y-6">
            {/* Contact Information Panel */}
            <div className="bg-white rounded-lg border border-slate-200 p-6">
              <h3 className="text-lg font-semibold text-slate-900 mb-4">
                Contact Information
              </h3>
              <div className="space-y-4">
                {contact.email && (
                  <div>
                    <p className="text-xs text-slate-600 mb-1">Work Email</p>
                    <p className="text-sm text-slate-900 break-all">
                      {contact.email}
                    </p>
                  </div>
                )}
                {contact.mobile && (
                  <div>
                    <p className="text-xs text-slate-600 mb-1">Mobile</p>
                    <p className="text-sm text-slate-900">{contact.mobile}</p>
                  </div>
                )}
                {contact.directPhone && (
                  <div>
                    <p className="text-xs text-slate-600 mb-1">Direct Phone</p>
                    <p className="text-sm text-slate-900">
                      {contact.directPhone}
                    </p>
                  </div>
                )}
                {contact.linkedIn && (
                  <div>
                    <p className="text-xs text-slate-600 mb-1">LinkedIn</p>
                    <a
                      href={contact.linkedIn}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-indigo-600 hover:text-indigo-700 text-sm flex items-center gap-2"
                    >
                      <ExternalLink className="w-3 h-3" />
                      View Profile
                    </a>
                  </div>
                )}
                {contact.department && (
                  <div>
                    <p className="text-xs text-slate-600 mb-1">Department</p>
                    <p className="text-sm text-slate-900">
                      {contact.department}
                    </p>
                  </div>
                )}
                <div>
                  <p className="text-xs text-slate-600 mb-1">Last Contacted</p>
                  <p className="text-sm text-slate-900">
                    {contact.lastContactedAt
                      ? format(new Date(contact.lastContactedAt), "d MMM yyyy")
                      : "Never"}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-600 mb-1">Created</p>
                  <p className="text-sm text-slate-900">
                    {format(new Date(contact.createdAt), "d MMM yyyy")}
                  </p>
                </div>
              </div>
            </div>

            {/* Deals Panel */}
            <div className="bg-white rounded-lg border border-slate-200 p-6">
              <h3 className="text-lg font-semibold text-slate-900 mb-4">
                Deals
                {contact.deals && (
                  <span className="ml-2 inline-block px-2 py-1 bg-slate-100 text-slate-700 rounded text-sm font-medium">
                    {contact.deals.length}
                  </span>
                )}
              </h3>

              {contact.deals && contact.deals.length > 0 ? (
                <div className="space-y-3">
                  {contact.deals.map((deal) => (
                    <button
                      key={deal.id}
                      onClick={() => router.push(`/deals/${deal.id}`)}
                      className="w-full text-left p-3 rounded-lg hover:bg-slate-50 transition-colors border border-transparent hover:border-slate-200"
                    >
                      <p className="font-medium text-slate-900 truncate mb-2">
                        {deal.title}
                      </p>
                      <Badge size="sm" variant="info">
                        {deal.stage.name}
                      </Badge>
                      {deal.value && (
                        <p className="text-sm text-slate-600 mt-2">
                          £{parseFloat(deal.value.toString()).toLocaleString('en-GB', {
                            minimumFractionDigits: 0,
                            maximumFractionDigits: 0,
                          })}
                        </p>
                      )}
                    </button>
                  ))}
                </div>
              ) : (
                <p className="text-slate-600 text-center py-6">No deals yet</p>
              )}
            </div>

            {/* Related Contacts Panel */}
            {contact.company && relatedContacts.length > 0 && (
              <div className="bg-white rounded-lg border border-slate-200 p-6">
                <h3 className="text-lg font-semibold text-slate-900 mb-4">
                  Also at {contact.company.name}
                </h3>
                <div className="space-y-3">
                  {relatedContacts.map((relContact) => (
                    <button
                      key={relContact.id}
                      onClick={() => router.push(`/contacts/${relContact.id}`)}
                      className="w-full text-left p-3 rounded-lg hover:bg-slate-50 transition-colors border border-transparent hover:border-slate-200"
                    >
                      <div className="flex items-start gap-3">
                        <div
                          className={`${getAvatarColor(relContact.id)} w-7 h-7 rounded-full flex items-center justify-center text-white text-xs font-semibold flex-shrink-0 mt-0.5`}
                        >
                          {getInitials(relContact.firstName, relContact.lastName)}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <p className="font-medium text-slate-900 truncate">
                              {relContact.firstName} {relContact.lastName}
                            </p>
                            {relContact.isDecisionMaker && (
                              <Star className="w-3 h-3 text-yellow-500 flex-shrink-0 fill-yellow-500" />
                            )}
                          </div>
                          {relContact.jobTitle && (
                            <p className="text-xs text-slate-600 truncate">
                              {relContact.jobTitle}
                            </p>
                          )}
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}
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
