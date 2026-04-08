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
  ChevronDown,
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
  demoCompleted: "NOT_SET" | "YES" | "NO" | "SKIPPED";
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
      const enrichRes = await fetch("/api/companies/enrich", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: company.website }),
      });
      const enrichJson = await enrichRes.json();
      if (!enrichRes.ok) throw new Error(enrichJson.error || "Enrichment failed");

      const data = enrichJson.data;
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

  const handleDemoStatusChange = async (dealId: string, newStatus: string) => {
    try {
      const res = await fetch(`/api/deals/${dealId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ demoCompleted: newStatus }),
      });
      if (!res.ok) throw new Error("Failed to update demo status");
      // Update local state
      setCompany((prev) => {
        if (!prev || !prev.deals) return prev;
        return {
          ...prev,
          deals: prev.deals.map((d) =>
            d.id === dealId ? { ...d, demoCompleted: newStatus as Deal["demoCompleted"] } : d
          ),
        };
      });
    } catch (err) {
      console.error("Error updating demo status:", err);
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

  const getDemoStatusColour = (status: string): string => {
    switch (status) {
      case "YES":
        return "text-green-700 bg-green-50 border-green-200";
      case "NO":
        return "text-red-700 bg-red-50 border-red-200";
      case "SKIPPED":
        return "text-amber-700 bg-amber-50 border-amber-200";
      default:
        return "text-slate-600 bg-slate-50 border-slate-200";
    }
  };

  const getDemoStatusLabel = (status: string): string => {
    switch (status) {
      case "YES": return "Yes";
      case "NO": return "No";
      case "SKIPPED": return "Skipped";
      default: return "Not Set";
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
      if (a.isPrimaryContact && !b.isPrimaryContact) return -1;
      if (!a.isPrimaryContact && b.isPrimaryContact) return 1;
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
      <PageHeader title={company.name} subtitle={company.tradingName || undefined} />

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
          {/* ══════════ Left / Middle Column (2/3) ══════════ */}
          <div className="lg:col-span-2 space-y-6">

            {/* Company Overview Card — consolidated info */}
            <div className="bg-white rounded-lg border border-slate-200 p-8">
              {/* Status badges row */}
              <div className="flex items-center gap-3 mb-5 flex-wrap">
                <Badge variant={getStatusVariant(company.status)}>
                  {company.status.replace(/_/g, " ")}
                </Badge>
                {company.leadPriority && (
                  <span className={`inline-block px-3 py-1 rounded-full text-sm font-medium border ${getPriorityColour(company.leadPriority)}`}>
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
                <div className="flex flex-wrap gap-2 mb-5">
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

              {/* Description */}
              {company.description && (
                <p className="text-slate-700 mb-5">{company.description}</p>
              )}

              {/* Contact & links row */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-3 mb-5">
                {company.website && (
                  <div className="flex items-center gap-3">
                    <Globe className="w-4 h-4 text-slate-400 flex-shrink-0" />
                    <a href={company.website} target="_blank" rel="noopener noreferrer"
                      className="text-indigo-600 hover:text-indigo-700 text-sm truncate">
                      {company.website}
                    </a>
                  </div>
                )}
                {company.linkedIn && (
                  <div className="flex items-center gap-3">
                    <ExternalLink className="w-4 h-4 text-slate-400 flex-shrink-0" />
                    <a href={company.linkedIn} target="_blank" rel="noopener noreferrer"
                      className="text-indigo-600 hover:text-indigo-700 text-sm">
                      LinkedIn Profile
                    </a>
                  </div>
                )}
                {company.mainPhone && (
                  <div className="flex items-center gap-3">
                    <Phone className="w-4 h-4 text-slate-400 flex-shrink-0" />
                    <a href={`tel:${company.mainPhone}`} className="text-slate-900 hover:text-indigo-600 text-sm">
                      {company.mainPhone}
                    </a>
                  </div>
                )}
                {company.mainEmail && (
                  <div className="flex items-center gap-3">
                    <Mail className="w-4 h-4 text-slate-400 flex-shrink-0" />
                    <a href={`mailto:${company.mainEmail}`} className="text-slate-900 hover:text-indigo-600 text-sm">
                      {company.mainEmail}
                    </a>
                  </div>
                )}
              </div>

              {/* Details grid */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 pt-5 border-t border-slate-200">
                <div>
                  <p className="text-xs text-slate-500 mb-0.5">Size</p>
                  <p className="text-sm font-medium text-slate-900">{getSizeLabel(company.size)}</p>
                </div>
                {company.annualRevenue && (
                  <div>
                    <p className="text-xs text-slate-500 mb-0.5">Revenue</p>
                    <p className="text-sm font-medium text-slate-900">{getRevenueLabel(company.annualRevenue)}</p>
                  </div>
                )}
                {company.source && (
                  <div>
                    <p className="text-xs text-slate-500 mb-0.5">Lead Source</p>
                    <p className="text-sm font-medium text-slate-900">{company.source}</p>
                  </div>
                )}
                {company.owner && (
                  <div>
                    <p className="text-xs text-slate-500 mb-0.5">Owner</p>
                    <p className="text-sm font-medium text-slate-900">{company.owner.name}</p>
                  </div>
                )}
                <div>
                  <p className="text-xs text-slate-500 mb-0.5">Created</p>
                  <p className="text-sm font-medium text-slate-900">{format(new Date(company.createdAt), "d MMM yyyy")}</p>
                </div>
                {company.registrationNumber && (
                  <div>
                    <p className="text-xs text-slate-500 mb-0.5">Co. House No.</p>
                    <p className="text-sm font-medium text-slate-900">{company.registrationNumber}</p>
                  </div>
                )}
                {company.vatNumber && (
                  <div>
                    <p className="text-xs text-slate-500 mb-0.5">VAT Number</p>
                    <p className="text-sm font-medium text-slate-900">{company.vatNumber}</p>
                  </div>
                )}
              </div>

              {/* Address */}
              {(company.addressLine1 || company.city || company.postcode) && (
                <div className="pt-5 mt-5 border-t border-slate-200">
                  <p className="text-xs text-slate-500 mb-1">Address</p>
                  <p className="text-sm text-slate-900">
                    {company.addressLine1 && <>{company.addressLine1}<br /></>}
                    {company.addressLine2 && <>{company.addressLine2}<br /></>}
                    {company.city}{company.county && ` ${company.county}`}{company.postcode && ` ${company.postcode}`}
                    {company.country && <><br />{company.country}</>}
                  </p>
                </div>
              )}
            </div>

            {/* Ecommerce Platforms */}
            {company.ecommercePlatforms && company.ecommercePlatforms.length > 0 && (
              <div className="bg-white rounded-lg border border-slate-200 p-6">
                <h2 className="text-base font-semibold text-slate-900 mb-3 flex items-center gap-2">
                  <Package className="w-4 h-4 text-slate-400" />
                  Ecommerce Platforms
                </h2>
                <div className="flex flex-wrap gap-2">
                  {company.ecommercePlatforms.map((platform) => (
                    <span key={platform}
                      className="inline-block px-3 py-1.5 bg-purple-50 text-purple-700 rounded-full text-sm font-medium">
                      {platform}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* Shipping Profile */}
            {(company.currentCouriers?.length || company.parcelsPerWeek ||
              company.marginPerShipment || company.totalWeeklyMargin || company.competitorPricing) && (
              <div className="bg-white rounded-lg border border-slate-200 p-6">
                <h2 className="text-base font-semibold text-slate-900 mb-4 flex items-center gap-2">
                  <Truck className="w-4 h-4 text-slate-400" />
                  Shipping Profile
                </h2>

                {company.currentCouriers && company.currentCouriers.length > 0 && (
                  <div className="mb-4">
                    <p className="text-sm text-slate-600 mb-2">Current Couriers</p>
                    <div className="flex flex-wrap gap-2">
                      {company.currentCouriers.map((courier) => (
                        <span key={courier}
                          className="inline-block px-3 py-1.5 bg-blue-50 text-blue-700 rounded-full text-sm font-medium">
                          {courier}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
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

            {/* Activity Timeline */}
            <div className="bg-white rounded-lg border border-slate-200 p-6">
              <h2 className="text-base font-semibold text-slate-900 mb-4">Activity</h2>
              {company.activities && company.activities.length > 0 ? (
                <div className="space-y-3">
                  {company.activities.map((activity) => (
                    <div key={activity.id}
                      className="flex gap-3 pb-3 border-b border-slate-100 last:border-b-0 last:pb-0">
                      <div className="flex-shrink-0 w-6 h-6 rounded-full bg-indigo-100 flex items-center justify-center text-indigo-600">
                        {getActivityIcon(activity.type)}
                      </div>
                      <div className="flex-1">
                        <p className="font-medium text-slate-900 text-sm">{activity.subject}</p>
                        {activity.description && (
                          <p className="text-xs text-slate-600 mt-0.5">{activity.description}</p>
                        )}
                        <p className="text-xs text-slate-500 mt-1">
                          {format(new Date(activity.createdAt), "d MMM yyyy")}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-slate-500 text-center py-6 text-sm">No activity recorded yet</p>
              )}
            </div>

            {/* Notes */}
            <div className="bg-white rounded-lg border border-slate-200 p-6">
              <h2 className="text-base font-semibold text-slate-900 mb-4">Notes</h2>
              {company.notes && company.notes.length > 0 ? (
                <div className="space-y-4">
                  {company.notes.map((note) => (
                    <div key={note.id}
                      className="pb-4 border-b border-slate-100 last:border-b-0 last:pb-0">
                      <div className="flex items-center justify-between mb-1">
                        <p className="font-medium text-slate-900 text-sm">{note.author?.name || "Unknown"}</p>
                        <p className="text-xs text-slate-500">{format(new Date(note.createdAt), "d MMM yyyy")}</p>
                      </div>
                      <p className="text-sm text-slate-700">{note.content}</p>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-slate-500 text-center py-6 text-sm">No notes yet</p>
              )}
            </div>
          </div>

          {/* ══════════ Right Column (1/3) — Deals & Contacts ══════════ */}
          <div className="space-y-6">

            {/* Deals Panel */}
            <div className="bg-white rounded-lg border border-slate-200 p-6">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-semibold text-slate-900 flex items-center gap-2">
                  Deals
                  {company.deals && (
                    <span className="inline-block px-2 py-0.5 bg-slate-100 text-slate-700 rounded text-sm font-medium">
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
                    <div key={deal.id} className="p-3 rounded-lg border border-slate-100 hover:border-slate-200 transition-colors">
                      <button
                        onClick={() => router.push(`/deals/${deal.id}`)}
                        className="w-full text-left"
                      >
                        <p className="font-medium text-slate-900 truncate text-sm mb-1.5">
                          {deal.title}
                        </p>
                        <div className="flex items-center gap-2 flex-wrap">
                          <Badge size="sm" variant="info">
                            {deal.stage.name}
                          </Badge>
                          {deal.value && (
                            <span className="text-sm font-semibold text-slate-700">
                              £{parseFloat(deal.value.toString()).toLocaleString("en-GB", {
                                minimumFractionDigits: 0,
                                maximumFractionDigits: 0,
                              })}
                            </span>
                          )}
                        </div>
                      </button>

                      {/* Demo Complete Dropdown */}
                      <div className="mt-2 pt-2 border-t border-slate-100">
                        <div className="flex items-center justify-between">
                          <label className="text-xs text-slate-500">Demo Completed</label>
                          <select
                            value={deal.demoCompleted}
                            onChange={(e) => handleDemoStatusChange(deal.id, e.target.value)}
                            onClick={(e) => e.stopPropagation()}
                            className={`text-xs font-medium px-2 py-1 rounded border cursor-pointer appearance-none pr-6 ${getDemoStatusColour(deal.demoCompleted)}`}
                            style={{ backgroundImage: "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 24 24' fill='none' stroke='%2364748b' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpolyline points='6 9 12 15 18 9'%3E%3C/polyline%3E%3C/svg%3E\")", backgroundRepeat: "no-repeat", backgroundPosition: "right 6px center" }}
                          >
                            <option value="NOT_SET">Not Set</option>
                            <option value="YES">Yes</option>
                            <option value="NO">No</option>
                            <option value="SKIPPED">Skipped</option>
                          </select>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-slate-500 text-center py-6 text-sm">No deals yet</p>
              )}
            </div>

            {/* Contacts Panel */}
            <div className="bg-white rounded-lg border border-slate-200 p-6">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-semibold text-slate-900">
                  Contacts
                  {company.contacts && (
                    <span className="ml-2 inline-block px-2 py-0.5 bg-slate-100 text-slate-700 rounded text-sm font-medium">
                      {company.contacts.length}
                    </span>
                  )}
                </h3>
                <button
                  onClick={() =>
                    router.push(`/contacts/new?companyId=${company.id}&companyName=${encodeURIComponent(company.name)}`)
                  }
                  className="text-indigo-600 hover:text-indigo-700 p-1"
                  title="Add Contact"
                >
                  <Plus className="w-5 h-5" />
                </button>
              </div>

              {company.contacts && company.contacts.length > 0 ? (
                <div className="space-y-2">
                  {sortedContacts(company.contacts).map((contact) => (
                    <button
                      key={contact.id}
                      onClick={() => router.push(`/contacts/${contact.id}`)}
                      className="w-full text-left p-3 rounded-lg hover:bg-slate-50 transition-colors border border-transparent hover:border-slate-200"
                    >
                      <div className="flex items-start gap-3">
                        <div className={`${getAvatarColor(contact.id)} w-8 h-8 rounded-full flex items-center justify-center text-white text-xs font-semibold flex-shrink-0 mt-0.5`}>
                          {getInitials(contact.firstName, contact.lastName)}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <p className="font-medium text-slate-900 truncate text-sm">
                              {contact.firstName} {contact.lastName}
                            </p>
                            {contact.isPrimaryContact && (
                              <span title="Primary Contact">
                                <User className="w-3.5 h-3.5 text-indigo-500 flex-shrink-0" />
                              </span>
                            )}
                            {contact.isDecisionMaker && (
                              <span title="Decision Maker">
                                <Star className="w-3.5 h-3.5 text-yellow-500 flex-shrink-0 fill-yellow-500" />
                              </span>
                            )}
                          </div>
                          {contact.jobTitle && (
                            <p className="text-xs text-slate-500 truncate">{contact.jobTitle}</p>
                          )}
                          {contact.email && (
                            <p className="text-xs text-slate-500 truncate">{contact.email}</p>
                          )}
                          {contact.mobile && (
                            <p className="text-xs text-slate-500">{contact.mobile}</p>
                          )}
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              ) : (
                <div className="text-center py-6">
                  <p className="text-slate-500 mb-3 text-sm">No contacts yet</p>
                  <button
                    onClick={() =>
                      router.push(`/contacts/new?companyId=${company.id}&companyName=${encodeURIComponent(company.name)}`)
                    }
                    className="text-indigo-600 hover:text-indigo-700 text-sm font-medium"
                  >
                    Add your first contact
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
