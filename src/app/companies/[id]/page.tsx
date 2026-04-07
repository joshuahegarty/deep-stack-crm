"use client";

import { useEffect, useState } from "react";
import { useRouter, useParams } from "next/navigation";
import PageHeader from "@/components/page-header";
import Badge from "@/components/badge";
import {
  ChevronLeft,
  Globe,
  Phone,
  Mail,
  Plus,
  Star,
  ExternalLink,
  Activity,
  MessageSquare,
  Calendar,
  Package,
  Truck,
  Tag,
  User,
  Sparkles,
  Check,
  AlertTriangle,
} from "lucide-react";
import { format } from "date-fns";

interface Contact {
  id: string;
  firstName: string;
  lastName: string;
  email?: string;
  mobile?: string;
  jobTitle?: string;
  isPrimaryContact: boolean;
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

interface CompanyTag {
  id: string;
  tag: {
    id: string;
    name: string;
    colour: string;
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
  leadPriority?: "HIGH" | "MEDIUM" | "LOW";
  source?: string;
  description?: string;
  ecommercePlatforms?: string[];
  currentCouriers?: string[];
  parcelsPerWeek?: number;
  marginPerShipment?: number;
  totalWeeklyMargin?: number;
  competitorPricing?: string;
  createdAt: string;
  contacts?: Contact[];
  deals?: Deal[];
  activities?: ActivityItem[];
  notes?: Note[];
  tags?: CompanyTag[];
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
  const [enriching, setEnriching] = useState(false);
  const [enrichResult, setEnrichResult] = useState<{ success: boolean; message: string } | null>(null);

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

  const handleEnrich = async () => {
    if (!company?.website) return;
    setEnriching(true);
    setEnrichResult(null);

    try {
      // Step 1: fetch enrichment data
      const enrichRes = await fetch("/api/companies/enrich", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: company.website }),
      });
      const enrichJson = await enrichRes.json();
      if (!enrichRes.ok) throw new Error(enrichJson.error || "Enrichment failed");

      const data = enrichJson.data;

      // Step 2: build a patch of only the fields that are currently empty on the company
      const patch: Record<string, unknown> = {};
      const tryPatch = (field: keyof Company, value: unknown) => {
        if (!value) return;
        const current = company[field];
        if (current === null || current === undefined || current === "" ||
            (Array.isArray(current) && current.length === 0)) {
          patch[field] = value;
        }
      };

      tryPatch("tradingName", data.tradingName);
      tryPatch("industry", data.industry);
      tryPatch("description", data.description);
      tryPatch("mainPhone", data.mainPhone);
      tryPatch("mainEmail", data.mainEmail);
      tryPatch("linkedIn", data.linkedIn);
      tryPatch("addressLine1", data.addressLine1);
      tryPatch("addressLine2", data.addressLine2);
      tryPatch("city", data.city);
      tryPatch("county", data.county);
      tryPatch("postcode", data.postcode);
      tryPatch("ecommercePlatforms", data.ecommercePlatforms);
      tryPatch("currentCouriers", data.currentCouriers);

      if (Object.keys(patch).length === 0) {
        setEnrichResult({ success: true, message: "All fields already populated — nothing new to add." });
        return;
      }

      // Step 3: PATCH the company record
      const updateRes = await fetch(`/api/companies/${companyId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });

      if (!updateRes.ok) throw new Error("Failed to update company with enriched data");

      const updated = await updateRes.json();
      setCompany(updated);
      setEnrichResult({ success: true, message: `Updated ${Object.keys(patch).length} field${Object.keys(patch).length !== 1 ? "s" : ""} from website.` });
    } catch (err) {
      setEnrichResult({ success: false, message: err instanceof Error ? err.message : "Enrichment failed" });
    } finally {
      setEnriching(false);
    }
  };

  const getSizeLabel = (size?: Company["size"]): string => {
    const labels: Record<string, string> = {
      SOLE_TRADER: "Sole Trader (1 employee)",
      MICRO: "Micro (2-9 employees)",
      SMALL: "Small (10-49 employees)",
      MEDIUM: "Medium (50-249 employees)",
      LARGE: "Large (250-999 employees)",
      ENTERPRISE: "Enterprise (1,000+ employees)",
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

  const getPriorityColour = (priority?: string): string => {
    switch (priority) {
      case "HIGH":
        return "bg-red-100 text-red-700 border-red-200";
      case "MEDIUM":
        return "bg-amber-100 text-amber-700 border-amber-200";
      case "LOW":
        return "bg-green-100 text-green-700 border-green-200";
      default:
        return "bg-slate-100 text-slate-600 border-slate-200";
    }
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
      // Primary contacts first
      if (a.isPrimaryContact && !b.isPrimaryContact) return -1;
      if (!a.isPrimaryContact && b.isPrimaryContact) return 1;
      // Then decision makers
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
        <div className="flex items-center justify-between mb-6">
          <button
            onClick={() => router.back()}
            className="flex items-center gap-2 text-indigo-600 hover:text-indigo-700 font-medium"
          >
            <ChevronLeft className="w-4 h-4" />
            Back
          </button>

          {company.website && (
            <button
              onClick={handleEnrich}
              disabled={enriching}
              className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors text-sm font-medium disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {enriching ? (
                <>
                  <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                  </svg>
                  Enriching...
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  Enrich from Website
                </>
              )}
            </button>
          )}
        </div>

        {enrichResult && (
          <div className={`mb-6 p-3 rounded-lg text-sm flex items-center gap-2 ${enrichResult.success ? "bg-green-50 border border-green-200 text-green-700" : "bg-red-50 border border-red-200 text-red-700"}`}>
            {enrichResult.success ? <Check className="w-4 h-4 flex-shrink-0" /> : <AlertTriangle className="w-4 h-4 flex-shrink-0" />}
            {enrichResult.message}
          </div>
        )}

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
              <div className="flex items-center gap-3 mb-4 flex-wrap">
                <Badge variant={getStatusVariant(company.status)}>
                  {company.status.replace(/_/g, " ")}
                </Badge>
                {company.leadPriority && (
                  <span
                    className={`inline-block px-3 py-1 rounded-full text-sm font-medium border ${getPriorityColour(company.leadPriority)}`}
                  >
                    {company.leadPriority} Priority
                  </span>
                )}
                {company.industry && (
                  <span className="inline-block px-3 py-1 bg-indigo-50 text-indigo-700 rounded-full text-sm font-medium">
                    {company.industry}
                  </span>
                )}
              </div>

              {/* Tags */}
              {company.tags && company.tags.length > 0 && (
                <div className="flex flex-wrap gap-2 mb-6">
                  {company.tags.map((ct) => (
                    <span
                      key={ct.id}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-slate-100 text-slate-700 rounded-full text-xs font-medium"
                    >
                      <Tag className="w-3 h-3" />
                      {ct.tag.name}
                    </span>
                  ))}
                </div>
              )}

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

            {/* Ecommerce Platforms Card */}
            {company.ecommercePlatforms && company.ecommercePlatforms.length > 0 && (
              <div className="bg-white rounded-lg border border-slate-200 p-8">
                <h2 className="text-lg font-semibold text-slate-900 mb-4 flex items-center gap-2">
                  <Package className="w-5 h-5 text-slate-400" />
                  Ecommerce Platforms
                </h2>
                <div className="flex flex-wrap gap-2">
                  {company.ecommercePlatforms.map((platform) => (
                    <span
                      key={platform}
                      className="inline-block px-3 py-1.5 bg-purple-50 text-purple-700 rounded-full text-sm font-medium"
                    >
                      {platform}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* Shipping Profile Card */}
            {(company.currentCouriers?.length ||
              company.parcelsPerWeek ||
              company.marginPerShipment ||
              company.totalWeeklyMargin ||
              company.competitorPricing) && (
              <div className="bg-white rounded-lg border border-slate-200 p-8">
                <h2 className="text-lg font-semibold text-slate-900 mb-6 flex items-center gap-2">
                  <Truck className="w-5 h-5 text-slate-400" />
                  Shipping Profile
                </h2>

                {company.currentCouriers && company.currentCouriers.length > 0 && (
                  <div className="mb-6">
                    <p className="text-sm text-slate-600 mb-2">Current Couriers</p>
                    <div className="flex flex-wrap gap-2">
                      {company.currentCouriers.map((courier) => (
                        <span
                          key={courier}
                          className="inline-block px-3 py-1.5 bg-blue-50 text-blue-700 rounded-full text-sm font-medium"
                        >
                          {courier}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-6">
                  {company.parcelsPerWeek !== undefined && company.parcelsPerWeek !== null && (
                    <div className="bg-slate-50 rounded-lg p-4">
                      <p className="text-sm text-slate-600 mb-1">Parcels Per Week</p>
                      <p className="text-2xl font-bold text-slate-900">
                        {company.parcelsPerWeek.toLocaleString("en-GB")}
                      </p>
                    </div>
                  )}
                  {company.marginPerShipment !== undefined && company.marginPerShipment !== null && (
                    <div className="bg-slate-50 rounded-lg p-4">
                      <p className="text-sm text-slate-600 mb-1">Margin Per Shipment</p>
                      <p className="text-2xl font-bold text-slate-900">
                        £{parseFloat(company.marginPerShipment.toString()).toFixed(2)}
                      </p>
                    </div>
                  )}
                  {company.totalWeeklyMargin !== undefined && company.totalWeeklyMargin !== null && (
                    <div className="bg-slate-50 rounded-lg p-4">
                      <p className="text-sm text-slate-600 mb-1">Total Weekly Margin</p>
                      <p className="text-2xl font-bold text-green-600">
                        £{parseFloat(company.totalWeeklyMargin.toString()).toLocaleString("en-GB", {
                          minimumFractionDigits: 2,
                          maximumFractionDigits: 2,
                        })}
                      </p>
                    </div>
                  )}
                </div>

                {company.competitorPricing && (
                  <div>
                    <p className="text-sm text-slate-600 mb-2">Competitor Pricing</p>
                    <div className="bg-amber-50 border border-amber-200 rounded-lg p-4">
                      <p className="text-slate-800 whitespace-pre-wrap">{company.competitorPricing}</p>
                    </div>
                  </div>
                )}
              </div>
            )}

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
                            {contact.isPrimaryContact && (
                              <span title="Primary Contact">
                                <User className="w-4 h-4 text-indigo-500 flex-shrink-0" />
                              </span>
                            )}
                            {contact.isDecisionMaker && (
                              <span title="Decision Maker">
                                <Star className="w-4 h-4 text-yellow-500 flex-shrink-0 fill-yellow-500" />
                              </span>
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
                          <div className="mt-2 flex items-center gap-1.5">
                            {contact.isPrimaryContact && (
                              <span className="inline-block px-2 py-0.5 bg-indigo-50 text-indigo-600 rounded text-xs font-medium">
                                Primary
                              </span>
                            )}
                            {contact.isDecisionMaker && (
                              <span className="inline-block px-2 py-0.5 bg-yellow-50 text-yellow-700 rounded text-xs font-medium">
                                Decision Maker
                              </span>
                            )}
                          </div>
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
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-semibold text-slate-900 flex items-center gap-2">
                  Deals
                  {company.deals && (
                    <span className="inline-block px-2 py-1 bg-slate-100 text-slate-700 rounded text-sm font-medium">
                      {company.deals.length}
                    </span>
                  )}
                </h3>
                <button
                  onClick={() => router.push(`/deals/new?companyId=${company.id}`)}
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors text-sm font-medium"
                >
                  <Plus className="w-3.5 h-3.5" />
                  New Deal
                </button>
              </div>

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
