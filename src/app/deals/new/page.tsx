"use client";

import { Suspense, useEffect, useState, useRef } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import PageHeader from "@/components/page-header";
import { ChevronLeft, Search, X, Building2 } from "lucide-react";

interface PipelineStage {
  id: string;
  name: string;
  probability: number;
}

interface CompanyResult {
  id: string;
  name: string;
  tradingName?: string;
  industry?: string;
  city?: string;
  status?: string;
  leadPriority?: string;
  ecommercePlatforms?: string[];
}

function NewDealForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [stages, setStages] = useState<PipelineStage[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Company search state
  const [companyQuery, setCompanyQuery] = useState("");
  const [companyResults, setCompanyResults] = useState<CompanyResult[]>([]);
  const [selectedCompany, setSelectedCompany] = useState<CompanyResult | null>(null);
  const [showCompanyDropdown, setShowCompanyDropdown] = useState(false);
  const [searchingCompanies, setSearchingCompanies] = useState(false);
  const companySearchRef = useRef<HTMLDivElement>(null);
  const searchTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [formData, setFormData] = useState({
    title: "",
    value: "",
    weeklyRevenue: "",
    weeklyMargin: "",
    parcelsPerWeek: "",
    marginPerShipment: "",
    googleFolderUrl: "",
    offerNotes: "",
    currency: "GBP",
    probability: "50",
    expectedCloseDate: "",
    stageId: "",
    ownerId: "",
    description: "",
  });

  useEffect(() => {
    const fetchStages = async () => {
      try {
        const res = await fetch("/api/pipeline-stages");
        if (!res.ok) throw new Error("Failed to fetch stages");
        const data = await res.json();
        setStages(data);
        if (data.length > 0) {
          setFormData((prev) => ({
            ...prev,
            stageId: data[0].id,
            probability: String(data[0].probability ?? 50),
          }));
        }
      } catch (err) {
        console.error(err);
      }
    };

    fetchStages();

    // Pre-fill company if companyId is in URL
    const prefillCompanyId = searchParams.get("companyId");
    if (prefillCompanyId) {
      fetch(`/api/companies/${prefillCompanyId}`)
        .then((res) => res.json())
        .then((company) => {
          if (company && company.id) {
            setSelectedCompany({
              id: company.id,
              name: company.name,
              tradingName: company.tradingName,
              industry: company.industry,
              city: company.city,
              status: company.status,
              leadPriority: company.leadPriority,
              ecommercePlatforms: company.ecommercePlatforms,
            });
          }
        })
        .catch(() => {});
    }

    // Fetch current user
    fetch("/api/users")
      .then((res) => res.json())
      .then((users) => {
        if (Array.isArray(users) && users.length > 0) {
          setFormData((prev) => ({ ...prev, ownerId: users[0].id }));
        }
      })
      .catch(() => {});
  }, []);

  // Close company dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (companySearchRef.current && !companySearchRef.current.contains(e.target as Node)) {
        setShowCompanyDropdown(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Company search with debounce
  const handleCompanySearch = (query: string) => {
    setCompanyQuery(query);
    if (searchTimeoutRef.current) clearTimeout(searchTimeoutRef.current);

    if (query.trim().length < 2) {
      setCompanyResults([]);
      setShowCompanyDropdown(false);
      return;
    }

    setSearchingCompanies(true);
    searchTimeoutRef.current = setTimeout(async () => {
      try {
        const res = await fetch(`/api/companies/search?q=${encodeURIComponent(query)}`);
        if (res.ok) {
          const data = await res.json();
          setCompanyResults(data);
          setShowCompanyDropdown(true);
        }
      } catch {
        console.error("Company search failed");
      } finally {
        setSearchingCompanies(false);
      }
    }, 300);
  };

  const selectCompany = (company: CompanyResult) => {
    setSelectedCompany(company);
    setCompanyQuery("");
    setCompanyResults([]);
    setShowCompanyDropdown(false);
  };

  const clearCompany = () => {
    setSelectedCompany(null);
    setCompanyQuery("");
  };

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>
  ) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleStageChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const stageId = e.target.value;
    const stage = stages.find((s) => s.id === stageId);
    setFormData((prev) => ({
      ...prev,
      stageId,
      probability: String(stage?.probability ?? prev.probability),
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const submitData = {
        ...formData,
        value: formData.value ? parseFloat(formData.value) : undefined,
        weeklyRevenue: formData.weeklyRevenue ? parseFloat(formData.weeklyRevenue) : undefined,
        weeklyMargin: formData.weeklyMargin ? parseFloat(formData.weeklyMargin) : undefined,
        parcelsPerWeek: formData.parcelsPerWeek ? parseInt(formData.parcelsPerWeek) : undefined,
        marginPerShipment: formData.marginPerShipment ? parseFloat(formData.marginPerShipment) : undefined,
        googleFolderUrl: formData.googleFolderUrl || undefined,
        offerNotes: formData.offerNotes || undefined,
        probability: formData.probability ? parseInt(formData.probability) : undefined,
        expectedCloseDate: formData.expectedCloseDate
          ? new Date(formData.expectedCloseDate).toISOString()
          : undefined,
        companyId: selectedCompany?.id || undefined,
      };

      const res = await fetch("/api/deals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(submitData),
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Failed to create deal");
      }

      const newDeal = await res.json();
      router.push(`/deals/${newDeal.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "An error occurred");
    } finally {
      setLoading(false);
    }
  };

  const priorityColour = (priority?: string) => {
    if (priority === "HIGH") return "bg-red-100 text-red-700";
    if (priority === "MEDIUM") return "bg-amber-100 text-amber-700";
    if (priority === "LOW") return "bg-green-100 text-green-700";
    return "bg-slate-100 text-slate-600";
  };

  return (
    <div>
      <PageHeader title="New Deal" />

      <div className="p-8">
        <div className="max-w-2xl">
          <button
            onClick={() => router.back()}
            className="flex items-center gap-2 text-indigo-600 hover:text-indigo-700 mb-6 font-medium"
          >
            <ChevronLeft className="w-4 h-4" />
            Back
          </button>

          <form
            onSubmit={handleSubmit}
            className="bg-white rounded-lg border border-slate-200 p-8"
          >
            {error && (
              <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-lg text-red-800">
                {error}
              </div>
            )}

            <div className="mb-6">
              <label className="block text-sm font-medium text-slate-700 mb-2">
                Deal Title *
              </label>
              <input
                type="text"
                name="title"
                value={formData.title}
                onChange={handleChange}
                required
                className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-600"
              />
            </div>

            {/* Company Selector */}
            <div className="mb-6" ref={companySearchRef}>
              <label className="block text-sm font-medium text-slate-700 mb-2">
                Company
              </label>

              {selectedCompany ? (
                <div className="flex items-center gap-3 p-3 bg-slate-50 border border-slate-200 rounded-lg">
                  <Building2 className="w-5 h-5 text-slate-400 flex-shrink-0" />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-slate-900">{selectedCompany.name}</p>
                    <div className="flex items-center gap-2 mt-0.5">
                      {selectedCompany.industry && (
                        <span className="text-xs text-slate-500">{selectedCompany.industry}</span>
                      )}
                      {selectedCompany.city && (
                        <span className="text-xs text-slate-500">{selectedCompany.city}</span>
                      )}
                      {selectedCompany.leadPriority && (
                        <span className={`text-xs px-1.5 py-0.5 rounded font-medium ${priorityColour(selectedCompany.leadPriority)}`}>
                          {selectedCompany.leadPriority}
                        </span>
                      )}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={clearCompany}
                    className="p-1 text-slate-400 hover:text-red-500 transition-colors"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              ) : (
                <div className="relative">
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                    <input
                      type="text"
                      value={companyQuery}
                      onChange={(e) => handleCompanySearch(e.target.value)}
                      onFocus={() => companyResults.length > 0 && setShowCompanyDropdown(true)}
                      placeholder="Search for a company..."
                      className="w-full pl-9 pr-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-600"
                    />
                    {searchingCompanies && (
                      <div className="absolute right-3 top-1/2 -translate-y-1/2">
                        <div className="w-4 h-4 border-2 border-slate-300 border-t-indigo-600 rounded-full animate-spin" />
                      </div>
                    )}
                  </div>

                  {showCompanyDropdown && companyResults.length > 0 && (
                    <div className="absolute z-10 w-full mt-1 bg-white border border-slate-200 rounded-lg shadow-lg max-h-60 overflow-y-auto">
                      {companyResults.map((company) => (
                        <button
                          key={company.id}
                          type="button"
                          onClick={() => selectCompany(company)}
                          className="w-full text-left px-4 py-3 hover:bg-slate-50 transition-colors border-b border-slate-100 last:border-b-0"
                        >
                          <div className="flex items-center justify-between">
                            <p className="text-sm font-medium text-slate-900">{company.name}</p>
                            {company.leadPriority && (
                              <span className={`text-xs px-1.5 py-0.5 rounded font-medium ${priorityColour(company.leadPriority)}`}>
                                {company.leadPriority}
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-2 mt-0.5">
                            {company.industry && (
                              <span className="text-xs text-slate-500">{company.industry}</span>
                            )}
                            {company.city && (
                              <span className="text-xs text-slate-400">{company.city}</span>
                            )}
                            {company.ecommercePlatforms && company.ecommercePlatforms.length > 0 && (
                              <span className="text-xs text-purple-600">
                                {company.ecommercePlatforms.join(", ")}
                              </span>
                            )}
                          </div>
                        </button>
                      ))}
                    </div>
                  )}

                  {showCompanyDropdown && companyResults.length === 0 && companyQuery.trim().length >= 2 && !searchingCompanies && (
                    <div className="absolute z-10 w-full mt-1 bg-white border border-slate-200 rounded-lg shadow-lg p-4">
                      <p className="text-sm text-slate-500 text-center">No companies found</p>
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="mb-6">
              <label className="block text-sm font-medium text-slate-700 mb-2">
                Total Deal Value
              </label>
              <div className="flex items-center gap-2">
                <span className="text-slate-600">£</span>
                <input
                  type="number"
                  name="value"
                  value={formData.value}
                  onChange={handleChange}
                  step="0.01"
                  placeholder="Total/headline contract value"
                  className="flex-1 px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-600"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-6 mb-6">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">
                  Proposed Weekly Revenue
                </label>
                <div className="flex items-center gap-2">
                  <span className="text-slate-600">£</span>
                  <input
                    type="number"
                    name="weeklyRevenue"
                    value={formData.weeklyRevenue}
                    onChange={handleChange}
                    step="0.01"
                    placeholder="per week"
                    className="flex-1 px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-600"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">
                  Proposed Weekly Margin
                </label>
                <div className="flex items-center gap-2">
                  <span className="text-slate-600">£</span>
                  <input
                    type="number"
                    name="weeklyMargin"
                    value={formData.weeklyMargin}
                    onChange={handleChange}
                    step="0.01"
                    placeholder="per week"
                    className="flex-1 px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-600"
                  />
                </div>
                {formData.weeklyRevenue && formData.weeklyMargin && parseFloat(formData.weeklyRevenue) > 0 && (
                  <p className="text-xs text-slate-500 mt-1">
                    {((parseFloat(formData.weeklyMargin) / parseFloat(formData.weeklyRevenue)) * 100).toFixed(1)}% margin
                  </p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-6 mb-6">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">
                  Parcels per Week
                </label>
                <input
                  type="number"
                  name="parcelsPerWeek"
                  value={formData.parcelsPerWeek}
                  onChange={handleChange}
                  placeholder="e.g. 500"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-600"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">
                  Margin per Shipment
                </label>
                <div className="flex items-center gap-2">
                  <span className="text-slate-600">£</span>
                  <input
                    type="number"
                    name="marginPerShipment"
                    value={formData.marginPerShipment}
                    onChange={handleChange}
                    step="0.01"
                    placeholder="per parcel"
                    className="flex-1 px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-600"
                  />
                </div>
              </div>
            </div>

            <div className="mb-6">
              <label className="block text-sm font-medium text-slate-700 mb-2">
                Google Folder URL
              </label>
              <input
                type="url"
                name="googleFolderUrl"
                value={formData.googleFolderUrl}
                onChange={handleChange}
                placeholder="https://drive.google.com/..."
                className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-600"
              />
            </div>

            <div className="mb-6">
              <label className="block text-sm font-medium text-slate-700 mb-2">
                Pipeline Stage *
              </label>
              <select
                name="stageId"
                value={formData.stageId}
                onChange={handleStageChange}
                required
                className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-600"
              >
                <option value="">Select a stage</option>
                {stages.map((stage) => (
                  <option key={stage.id} value={stage.id}>
                    {stage.name} ({stage.probability ?? 50}%)
                  </option>
                ))}
              </select>
            </div>

            <div className="mb-6">
              <label className="block text-sm font-medium text-slate-700 mb-2">
                Expected Close Date
              </label>
              <input
                type="date"
                name="expectedCloseDate"
                value={formData.expectedCloseDate}
                onChange={handleChange}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-600"
              />
            </div>

            <div className="mb-6">
              <label className="block text-sm font-medium text-slate-700 mb-2">
                Notes about what we&apos;ve offered
              </label>
              <textarea
                name="offerNotes"
                value={formData.offerNotes}
                onChange={handleChange}
                rows={3}
                placeholder="Pricing, SLAs, sweeteners etc."
                className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-600"
              />
            </div>

            <div className="mb-8">
              <label className="block text-sm font-medium text-slate-700 mb-2">
                Description
              </label>
              <textarea
                name="description"
                value={formData.description}
                onChange={handleChange}
                rows={3}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-600"
              />
            </div>

            <div className="flex gap-4">
              <button
                type="submit"
                disabled={loading}
                className="px-6 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors font-medium disabled:opacity-50"
              >
                {loading ? "Saving..." : "Save Deal"}
              </button>
              <button
                type="button"
                onClick={() => router.back()}
                className="px-6 py-2 border border-slate-300 text-slate-700 rounded-lg hover:bg-slate-50 transition-colors font-medium"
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

export default function NewDealPage() {
  return (
    <Suspense fallback={<div className="p-8 text-slate-500">Loading...</div>}>
      <NewDealForm />
    </Suspense>
  );
}
