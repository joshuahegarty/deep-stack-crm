"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { useRouter, useParams } from "next/navigation";
import PageHeader from "@/components/page-header";
import { ChevronDown, X, Plus, Globe, Sparkles, Check, AlertTriangle } from "lucide-react";

type CompanyStatus = "PROSPECT" | "QUALIFIED" | "ACTIVE_CUSTOMER" | "INACTIVE" | "CHURNED" | "DO_NOT_CONTACT";
type CompanySize = "SOLE_TRADER" | "MICRO" | "SMALL" | "MEDIUM" | "LARGE" | "ENTERPRISE";
type AnnualRevenue = "UNDER_100K" | "FROM_100K_TO_500K" | "FROM_500K_TO_1M" | "FROM_1M_TO_5M" | "FROM_5M_TO_10M" | "FROM_10M_TO_50M" | "OVER_50M";
type LeadPriority = "HIGH" | "MEDIUM" | "LOW" | "";

const ECOMMERCE_PLATFORMS = [
  "Not Applicable",
  "Shopify",
  "Amazon",
  "eBay",
  "TikTok Shop",
  "WooCommerce",
  "Magento",
  "BigCommerce",
  "Etsy",
  "Wix",
  "Squarespace",
  "PrestaShop",
  "OpenCart",
  "Not On The High Street",
  "Faire",
  "Other",
];

const COURIER_OPTIONS = [
  "Royal Mail",
  "DPD",
  "DHL",
  "Hermes / Evri",
  "UPS",
  "FedEx",
  "Yodel",
  "ParcelForce",
  "Amazon Logistics",
  "TNT",
  "DX Delivery",
  "Collect+",
  "Other",
];

interface FormData {
  name: string;
  tradingName: string;
  industry: string;
  size: CompanySize;
  annualRevenue: AnnualRevenue;
  website: string;
  mainPhone: string;
  mainEmail: string;
  linkedIn: string;
  addressLine1: string;
  addressLine2: string;
  city: string;
  county: string;
  postcode: string;
  country: string;
  status: CompanyStatus;
  leadPriority: LeadPriority;
  source: string;
  ownerId: string;
  description: string;
  registrationNumber: string;
  vatNumber: string;
  ecommercePlatforms: string[];
  currentCouriers: string[];
  competitorPricing: string;
  tags: string[];
}

// ─── Multi-Select Dropdown Component ──────────────────────────────────────────

function MultiSelect({
  label,
  options,
  selected,
  onChange,
  placeholder = "Select options...",
}: {
  label: string;
  options: string[];
  selected: string[];
  onChange: (selected: string[]) => void;
  placeholder?: string;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (ref.current && !ref.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const toggleOption = (option: string) => {
    if (selected.includes(option)) {
      onChange(selected.filter((s) => s !== option));
    } else {
      onChange([...selected, option]);
    }
  };

  const removeOption = (option: string) => {
    onChange(selected.filter((s) => s !== option));
  };

  return (
    <div>
      <label className="block text-sm font-medium text-slate-700 mb-2">
        {label}
      </label>
      <div ref={ref} className="relative">
        <button
          type="button"
          onClick={() => setIsOpen(!isOpen)}
          className="w-full min-h-[42px] px-4 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-600 focus:border-transparent bg-white text-left flex items-center justify-between gap-2"
        >
          <div className="flex-1 flex flex-wrap gap-1.5">
            {selected.length === 0 ? (
              <span className="text-slate-400">{placeholder}</span>
            ) : (
              selected.map((item) => (
                <span
                  key={item}
                  className="inline-flex items-center gap-1 px-2.5 py-0.5 bg-indigo-50 text-indigo-700 rounded-full text-sm font-medium"
                >
                  {item}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      removeOption(item);
                    }}
                    className="hover:text-indigo-900"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              ))
            )}
          </div>
          <ChevronDown
            className={`w-4 h-4 text-slate-400 flex-shrink-0 transition-transform ${isOpen ? "rotate-180" : ""}`}
          />
        </button>

        {isOpen && (
          <div className="absolute z-10 mt-1 w-full bg-white border border-slate-200 rounded-lg shadow-lg max-h-60 overflow-y-auto">
            {options.map((option) => (
              <button
                key={option}
                type="button"
                onClick={() => toggleOption(option)}
                className={`w-full text-left px-4 py-2.5 text-sm hover:bg-slate-50 flex items-center gap-3 ${
                  selected.includes(option) ? "bg-indigo-50 text-indigo-700" : "text-slate-700"
                }`}
              >
                <span
                  className={`w-4 h-4 rounded border flex-shrink-0 flex items-center justify-center ${
                    selected.includes(option)
                      ? "bg-indigo-600 border-indigo-600 text-white"
                      : "border-slate-300"
                  }`}
                >
                  {selected.includes(option) && (
                    <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                    </svg>
                  )}
                </span>
                {option}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// ─── Tag Input Component ──────────────────────────────────────────────────────

function TagInput({
  tags,
  onChange,
}: {
  tags: string[];
  onChange: (tags: string[]) => void;
}) {
  const [input, setInput] = useState("");
  const [suggestions, setSuggestions] = useState<Array<{ id: string; name: string }>>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (ref.current && !ref.current.contains(event.target as Node)) {
        setShowSuggestions(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const fetchSuggestions = useCallback(async (query: string) => {
    if (query.length < 1) {
      setSuggestions([]);
      return;
    }
    try {
      const res = await fetch(`/api/tags?q=${encodeURIComponent(query)}`);
      if (res.ok) {
        const data = await res.json();
        setSuggestions(data.filter((t: { name: string }) => !tags.includes(t.name)));
      }
    } catch {
      // Ignore errors
    }
  }, [tags]);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    setInput(value);
    setShowSuggestions(true);
    fetchSuggestions(value);
  };

  const addTag = (tagName: string) => {
    const trimmed = tagName.trim();
    if (trimmed && !tags.includes(trimmed)) {
      onChange([...tags, trimmed]);
    }
    setInput("");
    setShowSuggestions(false);
  };

  const removeTag = (tagName: string) => {
    onChange(tags.filter((t) => t !== tagName));
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" || e.key === ",") {
      e.preventDefault();
      if (input.trim()) {
        addTag(input);
      }
    }
    if (e.key === "Backspace" && input === "" && tags.length > 0) {
      removeTag(tags[tags.length - 1]);
    }
  };

  return (
    <div>
      <label className="block text-sm font-medium text-slate-700 mb-2">
        Tags
      </label>
      <div ref={ref} className="relative">
        <div className="w-full min-h-[42px] px-3 py-2 border border-slate-300 rounded-lg focus-within:ring-2 focus-within:ring-indigo-600 focus-within:border-transparent bg-white flex flex-wrap items-center gap-1.5">
          {tags.map((tag) => (
            <span
              key={tag}
              className="inline-flex items-center gap-1 px-2.5 py-0.5 bg-indigo-50 text-indigo-700 rounded-full text-sm font-medium"
            >
              {tag}
              <button
                type="button"
                onClick={() => removeTag(tag)}
                className="hover:text-indigo-900"
              >
                <X className="w-3 h-3" />
              </button>
            </span>
          ))}
          <input
            type="text"
            value={input}
            onChange={handleInputChange}
            onKeyDown={handleKeyDown}
            placeholder={tags.length === 0 ? "Type to add tags..." : ""}
            className="flex-1 min-w-[120px] outline-none text-sm py-0.5"
          />
        </div>

        {showSuggestions && suggestions.length > 0 && (
          <div className="absolute z-10 mt-1 w-full bg-white border border-slate-200 rounded-lg shadow-lg max-h-40 overflow-y-auto">
            {suggestions.map((suggestion) => (
              <button
                key={suggestion.id}
                type="button"
                onClick={() => addTag(suggestion.name)}
                className="w-full text-left px-4 py-2 text-sm text-slate-700 hover:bg-slate-50"
              >
                {suggestion.name}
              </button>
            ))}
          </div>
        )}
        {showSuggestions && input.trim() && !suggestions.find((s) => s.name.toLowerCase() === input.trim().toLowerCase()) && (
          <div className="absolute z-10 mt-1 w-full bg-white border border-slate-200 rounded-lg shadow-lg">
            <button
              type="button"
              onClick={() => addTag(input)}
              className="w-full text-left px-4 py-2 text-sm text-indigo-600 hover:bg-slate-50 flex items-center gap-2"
            >
              <Plus className="w-3 h-3" />
              Create &quot;{input.trim()}&quot;
            </button>
          </div>
        )}
      </div>
      <p className="text-xs text-slate-500 mt-1.5">Press Enter or comma to add a tag</p>
    </div>
  );
}

// ─── Shared Styles ────────────────────────────────────────────────────────────

const selectStyle = {
  backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 12 12'%3E%3Cpath fill='%236b7280' d='M6 9L1 4h10z'/%3E%3C/svg%3E")`,
  backgroundRepeat: "no-repeat" as const,
  backgroundPosition: "right 1rem center",
  paddingRight: "2.5rem",
};

// ─── Main Form ────────────────────────────────────────────────────────────────

export default function EditCompanyPage() {
  const router = useRouter();
  const params = useParams();
  const companyId = params?.id as string;
  const [loading, setLoading] = useState(false);
  const [loadingCompany, setLoadingCompany] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showRegistration, setShowRegistration] = useState(false);
  const [showShipping, setShowShipping] = useState(false);

  // Fetch the existing company on mount and populate the form
  useEffect(() => {
    if (!companyId) return;
    fetch(`/api/companies/${companyId}`)
      .then((res) => {
        if (!res.ok) throw new Error("Failed to load company");
        return res.json();
      })
      .then((c) => {
        setFormData({
          name: c.name || "",
          tradingName: c.tradingName || "",
          industry: c.industry || "",
          size: (c.size || "") as CompanySize,
          annualRevenue: (c.annualRevenue || "") as AnnualRevenue,
          website: c.website || "",
          mainPhone: c.mainPhone || "",
          mainEmail: c.mainEmail || "",
          linkedIn: c.linkedIn || "",
          addressLine1: c.addressLine1 || "",
          addressLine2: c.addressLine2 || "",
          city: c.city || "",
          county: c.county || "",
          postcode: c.postcode || "",
          country: c.country || "United Kingdom",
          status: (c.status || "PROSPECT") as CompanyStatus,
          leadPriority: (c.leadPriority || "") as LeadPriority,
          source: c.source || "",
          ownerId: c.ownerId || "",
          description: c.description || "",
          registrationNumber: c.registrationNumber || "",
          vatNumber: c.vatNumber || "",
          ecommercePlatforms: Array.isArray(c.ecommercePlatforms) ? c.ecommercePlatforms : [],
          currentCouriers: Array.isArray(c.currentCouriers) ? c.currentCouriers : [],
          competitorPricing: c.competitorPricing || "",
          tags: Array.isArray(c.tags)
            ? c.tags.map((t: { name?: string } | string) => (typeof t === "string" ? t : t.name || ""))
                .filter(Boolean)
            : [],
        });
        // Auto-expand collapsed sections if they have data
        if (c.registrationNumber || c.vatNumber) setShowRegistration(true);
        if ((c.currentCouriers && c.currentCouriers.length > 0) || c.competitorPricing) setShowShipping(true);
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load company"))
      .finally(() => setLoadingCompany(false));
  }, [companyId]);

  const [enriching, setEnriching] = useState(false);
  const [enrichUrl, setEnrichUrl] = useState("");
  const [enrichedFields, setEnrichedFields] = useState<Set<string>>(new Set());
  const [enrichError, setEnrichError] = useState<string | null>(null);
  const [enrichConfidence, setEnrichConfidence] = useState<Record<string, string>>({});
  const [formData, setFormData] = useState<FormData>({
    name: "",
    tradingName: "",
    industry: "",
    size: "" as CompanySize,
    annualRevenue: "" as AnnualRevenue,
    website: "",
    mainPhone: "",
    mainEmail: "",
    linkedIn: "",
    addressLine1: "",
    addressLine2: "",
    city: "",
    county: "",
    postcode: "",
    country: "United Kingdom",
    status: "PROSPECT",
    leadPriority: "",
    source: "",
    ownerId: "",
    description: "",
    registrationNumber: "",
    vatNumber: "",
    ecommercePlatforms: [],
    currentCouriers: [],
    competitorPricing: "",
    tags: [],
  });

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>
  ) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  // ─── Enrichment helpers ─────────────────────────────────────────────────
  const enrichedClass = (field: string) =>
    enrichedFields.has(field) ? "border-green-300 bg-green-50" : "border-slate-300";

  const enrichDot = (field: string) =>
    enrichedFields.has(field) ? <span className="w-2 h-2 bg-green-500 rounded-full" title={`AI enriched (${enrichConfidence[field] || "unknown"} confidence)`} /> : null;

  // ─── AI Enrichment ─────────────────────────────────────────────────────
  const handleEnrich = async () => {
    if (!enrichUrl.trim()) return;
    setEnriching(true);
    setEnrichError(null);
    setEnrichedFields(new Set());

    try {
      const res = await fetch("/api/companies/enrich", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: enrichUrl.trim() }),
      });

      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Enrichment failed");

      const data = json.data;
      const filled = new Set<string>();

      // Map enriched data onto form fields — only fill empty fields
      setFormData((prev) => {
        const updated = { ...prev };

        const trySet = (field: keyof FormData, value: unknown) => {
          if (!value) return;
          const current = prev[field];
          // Only fill if the field is currently empty
          if (
            (typeof current === "string" && current.trim() === "") ||
            (Array.isArray(current) && current.length === 0)
          ) {
            if (Array.isArray(value)) {
              (updated as Record<string, unknown>)[field] = value;
            } else {
              (updated as Record<string, unknown>)[field] = String(value);
            }
            filled.add(field);
          }
        };

        trySet("name", data.name);
        trySet("tradingName", data.tradingName);
        trySet("industry", data.industry);
        trySet("description", data.description);
        trySet("mainPhone", data.mainPhone);
        trySet("mainEmail", data.mainEmail);
        trySet("website", data.website);
        trySet("linkedIn", data.linkedIn);
        trySet("addressLine1", data.addressLine1);
        trySet("addressLine2", data.addressLine2);
        trySet("city", data.city);
        trySet("county", data.county);
        trySet("postcode", data.postcode);
        trySet("registrationNumber", data.registrationNumber);
        trySet("vatNumber", data.vatNumber);
        trySet("ecommercePlatforms", data.ecommercePlatforms);
        trySet("currentCouriers", data.currentCouriers);
        if (data.size && !prev.size) {
          updated.size = data.size as CompanySize;
          filled.add("size");
        }

        return updated;
      });

      setEnrichedFields(filled);
      setEnrichConfidence(data.confidence || {});

      // Auto-expand sections if enrichment filled fields there
      if (data.registrationNumber || data.vatNumber) setShowRegistration(true);
      if (data.currentCouriers?.length > 0) setShowShipping(true);
    } catch (err) {
      setEnrichError(err instanceof Error ? err.message : "Enrichment failed");
    } finally {
      setEnriching(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      // Include empty values (as null) so the user can clear previously-set
      // fields via the edit form.
      const fullPayload: Record<string, unknown> = {};
      for (const [key, value] of Object.entries(formData)) {
        if (Array.isArray(value)) {
          fullPayload[key] = value;
        } else if (typeof value === "string") {
          fullPayload[key] = value.trim() === "" ? null : value.trim();
        } else {
          fullPayload[key] = value;
        }
      }

      const res = await fetch(`/api/companies/${companyId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(fullPayload),
      });

      if (!res.ok) {
        const data = await res.json();
        const details = [data.error, data.code, data.name, JSON.stringify(data.meta)].filter(Boolean).join(" | ");
        throw new Error(details || "Failed to save company");
      }

      router.push(`/companies/${companyId}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "An error occurred");
    } finally {
      setLoading(false);
    }
  };

  if (loadingCompany) {
    return (
      <div>
        <PageHeader title="Edit Company" />
        <div className="p-8">
          <div className="max-w-4xl">
            <div className="bg-white rounded-lg border border-slate-200 p-8 animate-pulse">
              <div className="h-6 bg-slate-200 rounded w-1/3 mb-6" />
              <div className="space-y-4">
                <div className="h-10 bg-slate-100 rounded" />
                <div className="h-10 bg-slate-100 rounded" />
                <div className="h-10 bg-slate-100 rounded" />
                <div className="h-10 bg-slate-100 rounded" />
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div>
      <PageHeader title={`Edit ${formData.name || "Company"}`} />

      <div className="p-8">
        <div className="max-w-4xl">
          <form onSubmit={handleSubmit} className="bg-white rounded-lg border border-slate-200 p-8">
            {error && (
              <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-lg text-red-800">
                {error}
              </div>
            )}

            {/* AI Enrichment Section */}
            <div className="mb-8 p-6 bg-gradient-to-r from-indigo-50 to-purple-50 border border-indigo-200 rounded-lg">
              <div className="flex items-center gap-2 mb-3">
                <Sparkles className="w-5 h-5 text-indigo-600" />
                <h2 className="text-lg font-semibold text-indigo-900">AI Enrichment</h2>
              </div>
              <p className="text-sm text-indigo-700 mb-4">
                Paste a website URL and let AI auto-populate the company details. Saves you time and ensures data accuracy.
              </p>
              <div className="flex gap-3">
                <div className="flex-1 relative">
                  <Globe className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                  <input
                    type="text"
                    value={enrichUrl}
                    onChange={(e) => setEnrichUrl(e.target.value)}
                    onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); handleEnrich(); } }}
                    placeholder="e.g. www.example.co.uk"
                    className="w-full pl-10 pr-4 py-2.5 border border-indigo-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-600 focus:border-transparent bg-white"
                  />
                </div>
                <button
                  type="button"
                  onClick={handleEnrich}
                  disabled={enriching || !enrichUrl.trim()}
                  className="px-6 py-2.5 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors font-medium disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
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
                      Enrich
                    </>
                  )}
                </button>
              </div>

              {enrichError && (
                <div className="mt-3 p-3 bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 flex-shrink-0" />
                  {enrichError}
                </div>
              )}

              {enrichedFields.size > 0 && (
                <div className="mt-3 p-3 bg-green-50 border border-green-200 rounded-lg text-green-700 text-sm flex items-center gap-2">
                  <Check className="w-4 h-4 flex-shrink-0" />
                  <span>
                    Auto-populated {enrichedFields.size} field{enrichedFields.size !== 1 ? "s" : ""}.
                    Fields marked with <span className="inline-block w-2 h-2 bg-green-500 rounded-full mx-0.5" /> were filled by AI.
                    Review and adjust before saving.
                  </span>
                </div>
              )}
            </div>

            {/* Section 1: Company Details */}
            <div className="mb-8">
              <h2 className="text-lg font-semibold text-slate-900 mb-6 pb-4 border-b border-slate-200">
                Company Details
              </h2>

              <div className="mb-6">
                <label className="block text-sm font-medium text-slate-700 mb-2 flex items-center gap-1.5">
                  Company Name *
                  {enrichedFields.has("name") && <span className="w-2 h-2 bg-green-500 rounded-full" title="AI enriched" />}
                </label>
                <input
                  type="text"
                  name="name"
                  value={formData.name}
                  onChange={handleChange}
                  required
                  className={`w-full px-4 py-2.5 border rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-600 focus:border-transparent ${enrichedFields.has("name") ? "border-green-300 bg-green-50" : "border-slate-300"}`}
                />
              </div>

              <div className="grid grid-cols-2 gap-6 mb-6">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2 flex items-center gap-1.5">
                    Trading Name {enrichDot("tradingName")}
                  </label>
                  <input
                    type="text"
                    name="tradingName"
                    value={formData.tradingName}
                    onChange={handleChange}
                    placeholder="If different from company name"
                    className={`w-full px-4 py-2.5 border rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-600 focus:border-transparent ${enrichedClass("tradingName")}`}
                  />
                  <p className="text-xs text-slate-500 mt-2">If the business trades under a different name</p>
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2 flex items-center gap-1.5">
                    Industry {enrichDot("industry")}
                  </label>
                  <select
                    name="industry"
                    value={formData.industry}
                    onChange={handleChange}
                    className="w-full px-4 py-2.5 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-600 focus:border-transparent appearance-none bg-white"
                    style={selectStyle}
                  >
                    <option value="">Select industry</option>
                    <option value="Technology">Technology</option>
                    <option value="Financial Services">Financial Services</option>
                    <option value="Healthcare">Healthcare</option>
                    <option value="Manufacturing">Manufacturing</option>
                    <option value="Retail">Retail</option>
                    <option value="Ecommerce">Ecommerce</option>
                    <option value="Professional Services">Professional Services</option>
                    <option value="Construction">Construction</option>
                    <option value="Education">Education</option>
                    <option value="Media & Entertainment">Media & Entertainment</option>
                    <option value="Hospitality">Hospitality</option>
                    <option value="Real Estate">Real Estate</option>
                    <option value="Transport & Logistics">Transport & Logistics</option>
                    <option value="Energy & Utilities">Energy & Utilities</option>
                    <option value="Telecommunications">Telecommunications</option>
                    <option value="Government">Government</option>
                    <option value="Non-Profit">Non-Profit</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-6">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">
                    Company Size (Employees)
                  </label>
                  <select
                    name="size"
                    value={formData.size}
                    onChange={handleChange}
                    className="w-full px-4 py-2.5 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-600 focus:border-transparent appearance-none bg-white"
                    style={selectStyle}
                  >
                    <option value="">Select size</option>
                    <option value="SOLE_TRADER">Sole Trader (1 employee)</option>
                    <option value="MICRO">Micro (2-9 employees)</option>
                    <option value="SMALL">Small (10-49 employees)</option>
                    <option value="MEDIUM">Medium (50-249 employees)</option>
                    <option value="LARGE">Large (250-999 employees)</option>
                    <option value="ENTERPRISE">Enterprise (1,000+ employees)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">
                    Annual Revenue
                  </label>
                  <select
                    name="annualRevenue"
                    value={formData.annualRevenue}
                    onChange={handleChange}
                    className="w-full px-4 py-2.5 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-600 focus:border-transparent appearance-none bg-white"
                    style={selectStyle}
                  >
                    <option value="">Select revenue</option>
                    <option value="UNDER_100K">Under £100k</option>
                    <option value="FROM_100K_TO_500K">£100k-£500k</option>
                    <option value="FROM_500K_TO_1M">£500k-£1M</option>
                    <option value="FROM_1M_TO_5M">£1M-£5M</option>
                    <option value="FROM_5M_TO_10M">£5M-£10M</option>
                    <option value="FROM_10M_TO_50M">£10M-£50M</option>
                    <option value="OVER_50M">Over £50M</option>
                  </select>
                </div>
              </div>
            </div>

            {/* Section 2: Ecommerce */}
            <div className="mb-8">
              <h2 className="text-lg font-semibold text-slate-900 mb-6 pb-4 border-b border-slate-200">
                Ecommerce
              </h2>

              <MultiSelect
                label="Ecommerce Platforms"
                options={ECOMMERCE_PLATFORMS}
                selected={formData.ecommercePlatforms}
                onChange={(selected) => {
                  // "Not Applicable" is mutually exclusive with other options
                  const hadNA = formData.ecommercePlatforms.includes("Not Applicable");
                  const hasNA = selected.includes("Not Applicable");
                  if (hasNA && !hadNA) {
                    // Just selected N/A — clear everything else
                    setFormData((prev) => ({ ...prev, ecommercePlatforms: ["Not Applicable"] }));
                  } else if (hadNA && selected.length > 1) {
                    // Had N/A and added something else — remove N/A
                    setFormData((prev) => ({ ...prev, ecommercePlatforms: selected.filter((s) => s !== "Not Applicable") }));
                  } else {
                    setFormData((prev) => ({ ...prev, ecommercePlatforms: selected }));
                  }
                }}
                placeholder="Select platforms they sell on..."
              />
            </div>

            {/* Section 3: Contact Information */}
            <div className="mb-8">
              <h2 className="text-lg font-semibold text-slate-900 mb-6 pb-4 border-b border-slate-200">
                Contact Information
              </h2>

              <div className="mb-6">
                <label className="block text-sm font-medium text-slate-700 mb-2 flex items-center gap-1.5">
                  Website {enrichDot("website")}
                </label>
                <input
                  type="url"
                  name="website"
                  value={formData.website}
                  onChange={handleChange}
                  placeholder="https://"
                  className={`w-full px-4 py-2.5 border rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-600 focus:border-transparent ${enrichedClass("website")}`}
                />
              </div>

              <div className="grid grid-cols-2 gap-6 mb-6">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2 flex items-center gap-1.5">
                    Main Phone * {enrichDot("mainPhone")}
                  </label>
                  <input
                    type="tel"
                    name="mainPhone"
                    value={formData.mainPhone}
                    onChange={handleChange}
                    required
                    className={`w-full px-4 py-2.5 border rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-600 focus:border-transparent ${enrichedClass("mainPhone")}`}
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2 flex items-center gap-1.5">
                    Main Email * {enrichDot("mainEmail")}
                  </label>
                  <input
                    type="email"
                    name="mainEmail"
                    value={formData.mainEmail}
                    onChange={handleChange}
                    required
                    className={`w-full px-4 py-2.5 border rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-600 focus:border-transparent ${enrichedClass("mainEmail")}`}
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2 flex items-center gap-1.5">
                  LinkedIn {enrichDot("linkedIn")}
                </label>
                <input
                  type="url"
                  name="linkedIn"
                  value={formData.linkedIn}
                  onChange={handleChange}
                  placeholder="https://linkedin.com/company/..."
                  className={`w-full px-4 py-2.5 border rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-600 focus:border-transparent ${enrichedClass("linkedIn")}`}
                />
              </div>
            </div>

            {/* Section 4: Address */}
            <div className="mb-8">
              <h2 className="text-lg font-semibold text-slate-900 mb-6 pb-4 border-b border-slate-200">
                Address
              </h2>

              <div className="mb-6">
                <label className="block text-sm font-medium text-slate-700 mb-2 flex items-center gap-1.5">
                  Address Line 1 * {enrichDot("addressLine1")}
                </label>
                <input
                  type="text"
                  name="addressLine1"
                  value={formData.addressLine1}
                  onChange={handleChange}
                  required
                  className={`w-full px-4 py-2.5 border rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-600 focus:border-transparent ${enrichedClass("addressLine1")}`}
                />
              </div>

              <div className="mb-6">
                <label className="block text-sm font-medium text-slate-700 mb-2 flex items-center gap-1.5">
                  Address Line 2 {enrichDot("addressLine2")}
                </label>
                <input
                  type="text"
                  name="addressLine2"
                  value={formData.addressLine2}
                  onChange={handleChange}
                  className={`w-full px-4 py-2.5 border rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-600 focus:border-transparent ${enrichedClass("addressLine2")}`}
                />
              </div>

              <div className="grid grid-cols-3 gap-6 mb-6">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2 flex items-center gap-1.5">
                    City * {enrichDot("city")}
                  </label>
                  <input
                    type="text"
                    name="city"
                    value={formData.city}
                    onChange={handleChange}
                    required
                    className={`w-full px-4 py-2.5 border rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-600 focus:border-transparent ${enrichedClass("city")}`}
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2 flex items-center gap-1.5">
                    County {enrichDot("county")}
                  </label>
                  <input
                    type="text"
                    name="county"
                    value={formData.county}
                    onChange={handleChange}
                    className={`w-full px-4 py-2.5 border rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-600 focus:border-transparent ${enrichedClass("county")}`}
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2 flex items-center gap-1.5">
                    Postcode * {enrichDot("postcode")}
                  </label>
                  <input
                    type="text"
                    name="postcode"
                    value={formData.postcode}
                    onChange={handleChange}
                    required
                    className={`w-full px-4 py-2.5 border rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-600 focus:border-transparent ${enrichedClass("postcode")}`}
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">
                  Country
                </label>
                <select
                  name="country"
                  value={formData.country}
                  onChange={handleChange}
                  className="w-full px-4 py-2.5 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-600 focus:border-transparent appearance-none bg-white"
                  style={selectStyle}
                >
                  <option value="United Kingdom">United Kingdom</option>
                  <option value="Republic of Ireland">Republic of Ireland</option>
                  <option value="United States">United States</option>
                  <option value="Canada">Canada</option>
                  <option value="Australia">Australia</option>
                  <option value="Other">Other</option>
                </select>
              </div>
            </div>

            {/* Section 5: CRM Details */}
            <div className="mb-8">
              <h2 className="text-lg font-semibold text-slate-900 mb-6 pb-4 border-b border-slate-200">
                CRM Details
              </h2>

              <div className="grid grid-cols-3 gap-6 mb-6">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">
                    Status *
                  </label>
                  <select
                    name="status"
                    value={formData.status}
                    onChange={handleChange}
                    className="w-full px-4 py-2.5 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-600 focus:border-transparent appearance-none bg-white"
                    style={selectStyle}
                  >
                    <option value="PROSPECT">Prospect</option>
                    <option value="QUALIFIED">Qualified</option>
                    <option value="ACTIVE_CUSTOMER">Active Customer</option>
                    <option value="INACTIVE">Inactive</option>
                    <option value="CHURNED">Churned</option>
                    <option value="DO_NOT_CONTACT">Do Not Contact</option>
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">
                    Lead Priority *
                  </label>
                  <select
                    name="leadPriority"
                    value={formData.leadPriority}
                    onChange={handleChange}
                    required
                    className="w-full px-4 py-2.5 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-600 focus:border-transparent appearance-none bg-white"
                    style={selectStyle}
                  >
                    <option value="">Select priority</option>
                    <option value="HIGH">High</option>
                    <option value="MEDIUM">Medium</option>
                    <option value="LOW">Low</option>
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">
                    Lead Source *
                  </label>
                  <select
                    name="source"
                    value={formData.source}
                    onChange={handleChange}
                    required
                    className="w-full px-4 py-2.5 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-600 focus:border-transparent appearance-none bg-white"
                    style={selectStyle}
                  >
                    <option value="">Select source</option>
                    <option value="GHL">GHL</option>
                    <option value="Website">Website</option>
                    <option value="Referral">Referral</option>
                    <option value="LinkedIn">LinkedIn</option>
                    <option value="Cold Outreach">Cold Outreach</option>
                    <option value="Event">Event</option>
                    <option value="Partner">Partner</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
              </div>

              <div className="mb-6">
                <label className="block text-sm font-medium text-slate-700 mb-2">
                  Owner
                </label>
                <div className="w-full px-4 py-2.5 border border-slate-300 rounded-lg bg-slate-50 text-slate-600">
                  Admin User
                </div>
              </div>

              <div className="mb-6">
                <label className="block text-sm font-medium text-slate-700 mb-2 flex items-center gap-1.5">
                  Description {enrichDot("description")}
                </label>
                <textarea
                  name="description"
                  value={formData.description}
                  onChange={handleChange}
                  rows={3}
                  className={`w-full px-4 py-2.5 border rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-600 focus:border-transparent ${enrichedClass("description")}`}
                />
              </div>

              <TagInput
                tags={formData.tags}
                onChange={(tags) => {
                  // Auto-add matching courier names when a tag is added
                  const newTags = tags.filter((t) => !formData.tags.includes(t));
                  const updatedCouriers = [...formData.currentCouriers];
                  for (const tag of newTags) {
                    const matchedCourier = COURIER_OPTIONS.find(
                      (c) => c.toLowerCase() === tag.toLowerCase()
                    );
                    if (matchedCourier && !updatedCouriers.includes(matchedCourier)) {
                      updatedCouriers.push(matchedCourier);
                    }
                  }
                  setFormData((prev) => ({ ...prev, tags, currentCouriers: updatedCouriers }));
                }}
              />
            </div>

            {/* Section 6: Shipping Profile (Collapsible) */}
            <div className="mb-8">
              <button
                type="button"
                onClick={() => setShowShipping(!showShipping)}
                className="flex items-center gap-2 text-sm font-medium text-slate-900 pb-4 border-b border-slate-200 w-full hover:text-indigo-600 transition-colors"
              >
                <ChevronDown
                  className={`w-4 h-4 transition-transform ${showShipping ? "rotate-180" : ""}`}
                />
                Shipping Profile
              </button>

              {showShipping && (
                <div className="mt-6 space-y-6">
                  <MultiSelect
                    label="Current Couriers"
                    options={COURIER_OPTIONS}
                    selected={formData.currentCouriers}
                    onChange={(selected) =>
                      setFormData((prev) => ({ ...prev, currentCouriers: selected }))
                    }
                    placeholder="Select couriers..."
                  />

                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-2">
                      Competitor Pricing
                    </label>
                    <textarea
                      name="competitorPricing"
                      value={formData.competitorPricing}
                      onChange={handleChange}
                      rows={3}
                      placeholder="Enter any competitor pricing information..."
                      className="w-full px-4 py-2.5 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-600 focus:border-transparent"
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Section 7: Registration (Collapsible) */}
            <div className="mb-8">
              <button
                type="button"
                onClick={() => setShowRegistration(!showRegistration)}
                className="flex items-center gap-2 text-sm font-medium text-slate-900 pb-4 border-b border-slate-200 w-full hover:text-indigo-600 transition-colors"
              >
                <ChevronDown
                  className={`w-4 h-4 transition-transform ${showRegistration ? "rotate-180" : ""}`}
                />
                Registration Details
              </button>

              {showRegistration && (
                <div className="mt-6">
                  <div className="grid grid-cols-2 gap-6">
                    <div>
                      <label className="block text-sm font-medium text-slate-700 mb-2 flex items-center gap-1.5">
                        Company Registration Number {enrichDot("registrationNumber")}
                      </label>
                      <input
                        type="text"
                        name="registrationNumber"
                        value={formData.registrationNumber}
                        onChange={handleChange}
                        placeholder="Companies House number"
                        className={`w-full px-4 py-2.5 border rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-600 focus:border-transparent ${enrichedClass("registrationNumber")}`}
                      />
                      <p className="text-xs text-slate-500 mt-2">Companies House number</p>
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-slate-700 mb-2 flex items-center gap-1.5">
                        VAT Number {enrichDot("vatNumber")}
                      </label>
                      <input
                        type="text"
                        name="vatNumber"
                        value={formData.vatNumber}
                        onChange={handleChange}
                        className={`w-full px-4 py-2.5 border rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-600 focus:border-transparent ${enrichedClass("vatNumber")}`}
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Submit Buttons */}
            <div className="flex gap-4 pt-4 border-t border-slate-200">
              <button
                type="submit"
                disabled={loading || !formData.name}
                className="px-6 py-2.5 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors font-medium disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {loading ? "Saving..." : "Save Changes"}
              </button>
              <button
                type="button"
                onClick={() => router.back()}
                className="px-6 py-2.5 border border-slate-300 text-slate-700 rounded-lg hover:bg-slate-50 transition-colors font-medium"
              >
                Cancel
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
