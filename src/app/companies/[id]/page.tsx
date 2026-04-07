"use client";

import { useEffect, useState } from "react";
import { useRouter, useParams } from "next/navigation";
import PageHeader from "@/components/page-header";
import Badge from "@/components/badge";
import {
  ChevronLeft,
  Globe,
  MapPin,
  Phone,
  Mail,
  Plus,
  Star,
  ExternalLink,
  Activity,
  MessageSquare,
  Calendar,
} from "lucide-react";
import { format } from "date-fns";

interface Contact {
  id: string;
  firstName: string;
  lastName: string;
  email?: string;
  mobile?: string;
  jobTitle?: string;
  isDecisionMaker: boolean;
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

interface Activity {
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

interface Company {
  id: string;
  name: string;
  tradingName?: string;
  registrationNumber?: string;
  vatNumber?: string;
  website?: string;
  linkedIn?: string;
  industry?: string;
  annualRevenue?:
    | "UNDER_100K"
    | "FROM_100K_TO_500K"
    | "FROM_500K_TO_1M"
    | "FROM_1M_TO_5M"
    | "FROM_5M_TO_10M"
    | "FROM_10M_TO_50M"
    | "OVER_50M";
  size?: "SOLE_TRADER" | "MICRO" | "SMALL" | "MEDIUM" | "LARGE" | "ENTERPRISE";
  mainPhone?: string;
  mainEmail?: string;
  addressLine1?: string;
  addressLine2?: string;
  city?: string;
  county?: string;
  postcode?: string;
  country?: string;
  status: string;
  source?: string;
  description?: string;
  createdAt: string;
  contacts?: Contact[];
  deals?: Deal[];
  activities?: Activity[];
  notes?: Note[];
  owner?: {
    name: string;
  };
}

export default function CompanyDetailPage() {
  const router = useRouter();
  const params = useParams();
  const companyId = params.id as string;

  const [company, setCompany] = useState<Company | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchCompany = async () => {
      try {
        const res = await fetch(`/api/companies/${companyId}`);
        if (!res.ok) throw new Error("Failed to fetch company");
        const data = await res.json();
        setCompany(data);
      } catch (err) {
        setError(err instanceof Error ? err.message : "An error occurred");
      } finally {
        setLoading(false);
      }
    };

    fetchCompany();
  }, [companyId]);

  const getSizeLabel = (size?: Company["size"]): string => {
    const labels: Record<string, string> = {
      SOLE_TRADER: "Sole Trader (1)",
      MICRO: "Micro (2-9)",
      SMALL: "Small (10-49)",
      MEDIUM: "Medium (50-249)",
      LARGE: "Large (250-999)",
      ENTERPRISE: "Enterprise (1000+)",
    };
    return labels[size || ""] || "—";
  };

  const getRevenueLabel = (revenue?: Company["annualRevenue"]): string => {
    const labels: Record<string, string> = {
      UNDER_100K: "Under £100k",
      FROM_100K_TO_500K: "£100k - £500k",
      FROM_500K_TO_1M: "£500k - £1M",
      FROM_1M_TO_5M: "£1M - £5M",
      FROM_5M_TO_10M: "£5M - £10M",
      FROM_10M_TO_50M: "£10M - £50M",
      OVER_50M: "Over £50M",
    };
    return labels[revenue || ""] || "—";
  };

  const getStatusVariant = (
    status: string
  ): "success" | "warning" | "error" | "info" | "neutral" => {
    const statusMap: Record<string, "success" | "warning" | "error" | "info" | "neutral"> = {
      PROSPECT: "warning",
      QUALIFIED: "info",
      ACTIVE_CUSTOMER: "success",
      INACTIVE: "neutral",
      CHURNED: "error",
      DO_NOT_CONTACT: "error",
    };
    return statusMap[status] || "neutral";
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

  const sortedContacts = (contacts: Contact[]) => {
    return [...contacts].sort((a, b) => {
      if (a.isDecisionMaker && !b.isDecisionMaker) return -1;
      if (!a.isDecisionMaker && b.isDecisionMaker) return 1;
      return `${a.firstName} ${a.lastName}`.localeCompare(`${b.firstName} ${b.lastName}`);
    });
  };

  const getInitials = (firstName: string, lastName: string) => {
    return `${firstName[0]}${lastName[0]}`.toUpperCase();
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

  if (error || !company) {
    return (
      <div className="p-8">
        <div className="bg-red-50 border border-red-200 rounded-lg p-4 text-red-800">
          {error || "Company not found"}
        </div>
      </div>
    );
  }

  return (
    <div>
      <PageHeader title={company.name} />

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
            {/* Company Header Card */}
            <div className="bg-white rounded-lg border border-slate-200 p-8">
              <div className="mb-4">
                <h1 className="text-3xl font-bold text-slate-900 mb-1">
                  {company.name}
                </h1>
                {company.tradingName && (
                  <p className="text-slate-500 text-sm">{company.tradingName}</p>
                )}
              </div>
              <div className="flex items-center gap-3 mb-6">
                <Badge variant={getStatusVariant(company.status)}>
                  {company.status.replace(/_/g, " ")}
                </Badge>
                {company.industry && (
                  <span className="inline-block px-3 py-1 bg-indigo-50 text-indigo-700 rounded-full text-sm font-medium">
                    {company.industry}
                  </span>
                )}
              </div>

              <div className="space-y-4">
                {company.website && (
                  <div className="flex items-center gap-3">
                    <Globe className="w-5 h-5 text-slate-400 flex-shrink-0" />
                    <a
                      href={company.website}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-indigo-600 hover:text-indigo-700 break-all"
                    >
                      {company.website}
                    </a>
                  </div>
                )}
                {company.mainPhone && (
                  <div className="flex items-center gap-3">
                    <Phone className="w-5 h-5 text-slate-400 flex-shrink-0" />
                    <a
                      href={`tel:${company.mainPhone}`}
                      className="text-slate-900 hover:text-indigo-600"
                    >
                      {company.mainPhone}
                    </a>
                  </div>
                )}
                {company.mainEmail && (
                  <div className="flex items-center gap-3">
                    <Mail className="w-5 h-5 text-slate-400 flex-shrink-0" />
                    <a
                      href={`mailto:${company.mainEmail}`}
                      className="text-slate-900 hover:text-indigo-600"
                    >
                      {company.mainEmail}
                    </a>
                  </div>
                )}
              </div>
            </div>

            {/* About Section Card */}
            <div className="bg-white rounded-lg border border-slate-200 p-8">
              <h2 className="text-lg font-semibold text-slate-900 mb-6">
                About
              </h2>

              {company.description && (
                <div className="mb-6 pb-6 border-b border-slate-200">
                  <p className="text-slate-700">{company.description}</p>
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <p className="text-sm text-slate-600 mb-1">Company Size</p>
                  <p className="font-medium text-slate-900">
                    {getSizeLabel(company.size)}
                  </p>
                </div>
                {company.annualRevenue && (
                  <div>
                    <p className="text-sm text-slate-600 mb-1">
                      Annual Revenue
                    </p>
                    <p className="font-medium text-slate-900">
                      {getRevenueLabel(company.annualRevenue)}
                    </p>
                  </div>
                )}
                {company.source && (
                  <div>
                    <p className="text-sm text-slate-600 mb-1">Lead Source</p>
                    <p className="font-medium text-slate-900">
                      {company.source}
                    </p>
                  </div>
                )}
                {company.owner && (
                  <div>
                    <p className="text-sm text-slate-600 mb-1">Owner</p>
                    <p className="font-medium text-slate-900">
                      {company.owner.name}
                    </p>
                  </div>
                )}
                <div>
                  <p className="text-sm text-slate-600 mb-1">Created</p>
                  <p className="font-medium text-slate-900">
                    {format(new Date(company.createdAt), "d MMM yyyy")}
                  </p>
                </div>
              </div>

              {(company.addressLine1 ||
                company.addressLine2 ||
                company.city ||
                company.postcode) && (
                <div className="mt-6 pt-6 border-t border-slate-200">
                  <p className="text-sm text-slate-600 mb-2">Address</p>
                  <p className="text-slate-900">
                    {company.addressLine1 && <>{company.addressLine1}<br /></>}
                    {company.addressLine2 && <>{company.addressLine2}<br /></>}
                    {company.city && <>{company.city}</>}
                    {company.county && (
                      <>
                        {" "}
                        {company.county}
                      </>
                    )}
                    {company.postcode && (
                      <>
                        {" "}
                        {company.postcode}
                      </>
                    )}
                    <br />
                    {company.country}
                  </p>
                </div>
              )}
            </div>

            {/* Registration Card */}
            {(company.registrationNumber || company.vatNumber) && (
              <div className="bg-white rounded-lg border border-slate-200 p-8">
                <h2 className="text-lg font-semibold text-slate-900 mb-4">
                  Registration
                </h2>
                <div className="space-y-4">
                  {company.registrationNumber && (
                    <div>
                      <p className="text-sm text-slate-600 mb-1">
                        Companies House Number
                      </p>
                      <p className="font-medium text-slate-900">
                        {company.registrationNumber}
                      </p>
                    </div>
                  )}
                  {company.vatNumber && (
                    <div>
                      <p className="text-sm text-slate-600 mb-1">VAT Number</p>
                      <p className="font-medium text-slate-900">
                        {company.vatNumber}
                      </p>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Activity Timeline Card */}
            <div className="bg-white rounded-lg border border-slate-200 p-8">
              <h2 className="text-lg font-semibold text-slate-900 mb-6">
                Activity
              </h2>

              {company.activities && company.activities.length > 0 ? (
                <div className="space-y-4">
                  {company.activities.map((activity) => (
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

              {company.notes && company.notes.length > 0 ? (
                <div className="space-y-6">
                  {company.notes.map((note) => (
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
            {/* Contacts Panel */}
            <div className="bg-white rounded-lg border border-slate-200 p-6">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-semibold text-slate-900">
                  Contacts
                  {company.contacts && (
                    <span className="ml-2 inline-block px-2 py-1 bg-slate-100 text-slate-700 rounded text-sm font-medium">
                      {company.contacts.length}
                    </span>
                  )}
                </h3>
                <button
                  onClick={() =>
                    router.push(
                      `/contacts/new?companyId=${company.id}&companyName=${encodeURIComponent(company.name)}`
                    )
                  }
                  className="text-indigo-600 hover:text-indigo-700 p-1"
                  title="Add Contact"
                >
                  <Plus className="w-5 h-5" />
                </button>
              </div>

              {company.contacts && company.contacts.length > 0 ? (
                <div className="space-y-3">
                  {sortedContacts(company.contacts).map((contact) => (
                    <button
                      key={contact.id}
                      onClick={() => router.push(`/contacts/${contact.id}`)}
                      className="w-full text-left p-3 rounded-lg hover:bg-slate-50 transition-colors border border-transparent hover:border-slate-200"
                    >
                      <div className="flex items-start gap-3">
                        <div
                          className={`${getAvatarColor(contact.id)} w-8 h-8 rounded-full flex items-center justify-center text-white text-xs font-semibold flex-shrink-0 mt-0.5`}
                        >
                          {getInitials(contact.firstName, contact.lastName)}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <p className="font-medium text-slate-900 truncate">
                              {contact.firstName} {contact.lastName}
                            </p>
                            {contact.isDecisionMaker && (
                              <Star className="w-4 h-4 text-yellow-500 flex-shrink-0 fill-yellow-500" />
                            )}
                          </div>
                          {contact.jobTitle && (
                            <p className="text-xs text-slate-600 truncate">
                              {contact.jobTitle}
                            </p>
                          )}
                          {contact.email && (
                            <p className="text-xs text-slate-600 truncate">
                              {contact.email}
                            </p>
                          )}
                          {contact.mobile && (
                            <p className="text-xs text-slate-600">
                              {contact.mobile}
                            </p>
                          )}
                          {contact.status && (
                            <div className="mt-2">
                              <Badge size="sm" variant="neutral">
                                {contact.status}
                              </Badge>
                            </div>
                          )}
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              ) : (
                <div className="text-center py-6">
                  <p className="text-slate-600 mb-3">No contacts yet</p>
                  <button
                    onClick={() =>
                      router.push(
                        `/contacts/new?companyId=${company.id}&companyName=${encodeURIComponent(company.name)}`
                      )
                    }
                    className="text-indigo-600 hover:text-indigo-700 text-sm font-medium"
                  >
                    Add your first contact
                  </button>
                </div>
              )}
            </div>

            {/* Deals Panel */}
            <div className="bg-white rounded-lg border border-slate-200 p-6">
              <h3 className="text-lg font-semibold text-slate-900 mb-4">
                Deals
                {company.deals && (
                  <span className="ml-2 inline-block px-2 py-1 bg-slate-100 text-slate-700 rounded text-sm font-medium">
                    {company.deals.length}
                  </span>
                )}
              </h3>

              {company.deals && company.deals.length > 0 ? (
                <div className="space-y-3">
                  {company.deals.map((deal) => (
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

            {/* Quick Details Panel */}
            <div className="bg-white rounded-lg border border-slate-200 p-6">
              <h3 className="text-lg font-semibold text-slate-900 mb-4">
                Quick Details
              </h3>
              <div className="space-y-4">
                {company.linkedIn && (
                  <div>
                    <p className="text-xs text-slate-600 mb-1">LinkedIn</p>
                    <a
                      href={company.linkedIn}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-indigo-600 hover:text-indigo-700 text-sm flex items-center gap-2"
                    >
                      <ExternalLink className="w-4 h-4" />
                      View Profile
                    </a>
                  </div>
                )}
                {company.website && (
                  <div>
                    <p className="text-xs text-slate-600 mb-1">Website</p>
                    <a
                      href={company.website}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-indigo-600 hover:text-indigo-700 text-sm truncate"
                    >
                      {company.website}
                    </a>
                  </div>
                )}
                {company.mainPhone && (
                  <div>
                    <p className="text-xs text-slate-600 mb-1">Main Phone</p>
                    <p className="text-slate-900 font-medium text-sm">
                      {company.mainPhone}
                    </p>
                  </div>
                )}
                <div>
                  <p className="text-xs text-slate-600 mb-1">Created</p>
                  <p className="text-slate-900 text-sm">
                    {format(new Date(company.createdAt), "d MMM yyyy")}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
