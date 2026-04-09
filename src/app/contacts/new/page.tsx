"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { useRouter } from "next/navigation";
import PageHeader from "@/components/page-header";
import { ChevronLeft, X, ExternalLink, Building2, Search as SearchIcon } from "lucide-react";
import LinkedInFinder from "@/components/linkedin-finder";

interface Company {
  id: string;
  name: string;
  tradingName?: string;
  industry?: string;
  city?: string;
}

interface FormData {
  firstName: string;
  lastName: string;
  jobTitle: string;
  department: string;
  isPrimaryContact: boolean;
  isDecisionMaker: boolean;
  companyId: string | null;
  email: string;
  mobile: string;
  directPhone: string;
  linkedIn: string;
  status: string;
}

export default function NewContactPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [formData, setFormData] = useState<FormData>({
    firstName: "",
    lastName: "",
    jobTitle: "",
    department: "",
    isPrimaryContact: false,
    isDecisionMaker: false,
    companyId: null,
    email: "",
    mobile: "",
    directPhone: "",
    linkedIn: "",
    status: "LEAD",
  });

  const [selectedCompany, setSelectedCompany] = useState<Company | null>(null);
  const [showLinkedInFinder, setShowLinkedInFinder] = useState(false);
  const [companySearchInput, setCompanySearchInput] = useState("");
  const [companyResults, setCompanyResults] = useState<Company[]>([]);
  const [showCompanyDropdown, setShowCompanyDropdown] = useState(false);
  const [searchingCompany, setSearchingCompany] = useState(false);
  const debounceTimer = useRef<NodeJS.Timeout | null>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Pre-fill company if query params exist (from "Add Contact" on company page)
  useEffect(() => {
    const params = new URLSearchParams(
      typeof window !== "undefined" ? window.location.search : ""
    );
    const companyId = params.get("companyId");
    const companyName = params.get("companyName");

    if (companyId && companyName) {
      setSelectedCompany({ id: companyId, name: companyName });
      setFormData((prev) => ({ ...prev, companyId }));
    }
  }, []);

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(e.target as Node)
      ) {
        setShowCompanyDropdown(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>
  ) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleCompanySearch = useCallback(async (query: string) => {
    setCompanySearchInput(query);

    if (debounceTimer.current) clearTimeout(debounceTimer.current);

    if (query.trim().length === 0) {
      setCompanyResults([]);
      setShowCompanyDropdown(false);
      return;
    }

    debounceTimer.current = setTimeout(async () => {
      try {
        setSearchingCompany(true);
        const res = await fetch(
          `/api/companies/search?q=${encodeURIComponent(query)}`
        );
        if (!res.ok) throw new Error("Search failed");
        const data = await res.json();
        setCompanyResults(data);
        setShowCompanyDropdown(true);
      } catch {
        setCompanyResults([]);
      } finally {
        setSearchingCompany(false);
      }
    }, 300);
  }, []);

  const handleSelectCompany = (company: Company) => {
    setSelectedCompany(company);
    setFormData((prev) => ({ ...prev, companyId: company.id }));
    setCompanySearchInput("");
    setShowCompanyDropdown(false);
    setCompanyResults([]);
  };

  const handleUnlinkCompany = () => {
    setSelectedCompany(null);
    setFormData((prev) => ({ ...prev, companyId: null }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      if (!formData.firstName || !formData.lastName) {
        throw new Error("First name and last name are required");
      }

      const res = await fetch("/api/contacts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...formData,
          companyId: formData.companyId || undefined,
        }),
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Failed to create contact");
      }

      const newContact = await res.json();
      router.push(`/contacts/${newContact.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "An error occurred");
    } finally {
      setLoading(false);
    }
  };

  const getStatusColour = (status: string): string => {
    switch (status) {
      case "LEAD":
        return "bg-amber-500";
      case "ACTIVE":
      case "CUSTOMER":
        return "bg-green-500";
      case "INACTIVE":
        return "bg-slate-400";
      case "CHURNED":
      case "DO_NOT_CONTACT":
        return "bg-red-500";
      default:
        return "bg-slate-400";
    }
  };

  const inputClass =
    "w-full px-4 py-2.5 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-600 focus:border-transparent";
  const labelClass = "block text-sm font-medium text-slate-700 mb-2";

  return (
    <div>
      <PageHeader title="New Contact" />

      <div className="p-8">
        <div className="max-w-3xl">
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

            {/* Section 1: Personal Details */}
            <div className="mb-8">
              <h2 className="text-lg font-semibold text-slate-900 mb-6 pb-4 border-b border-slate-200">
                Personal Details
              </h2>

              <div className="grid grid-cols-2 gap-6 mb-6">
                <div>
                  <label className={labelClass}>First Name *</label>
                  <input
                    type="text"
                    name="firstName"
                    value={formData.firstName}
                    onChange={handleChange}
                    required
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass}>Last Name *</label>
                  <input
                    type="text"
                    name="lastName"
                    value={formData.lastName}
                    onChange={handleChange}
                    required
                    className={inputClass}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-6 mb-6">
                <div>
                  <label className={labelClass}>Job Title</label>
                  <input
                    type="text"
                    name="jobTitle"
                    value={formData.jobTitle}
                    onChange={handleChange}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass}>Department</label>
                  <select
                    name="department"
                    value={formData.department}
                    onChange={handleChange}
                    className={inputClass}
                  >
                    <option value="">Select department</option>
                    <option value="Leadership">Leadership</option>
                    <option value="Sales">Sales</option>
                    <option value="Marketing">Marketing</option>
                    <option value="Technology">Technology</option>
                    <option value="Finance">Finance</option>
                    <option value="Operations">Operations</option>
                    <option value="HR">HR</option>
                    <option value="Legal">Legal</option>
                    <option value="Delivery">Delivery</option>
                    <option value="Customer Success">Customer Success</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
              </div>

              {/* Primary Contact Toggle */}
              <div className="flex items-center gap-3 mb-4">
                <button
                  type="button"
                  role="switch"
                  aria-checked={formData.isPrimaryContact}
                  onClick={() =>
                    setFormData((prev) => ({
                      ...prev,
                      isPrimaryContact: !prev.isPrimaryContact,
                    }))
                  }
                  className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                    formData.isPrimaryContact ? "bg-indigo-600" : "bg-slate-300"
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                      formData.isPrimaryContact
                        ? "translate-x-6"
                        : "translate-x-1"
                    }`}
                  />
                </button>
                <span className="text-sm font-medium text-slate-700">
                  This is the primary contact for the company
                </span>
              </div>

              {/* Decision Maker Toggle */}
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  role="switch"
                  aria-checked={formData.isDecisionMaker}
                  onClick={() =>
                    setFormData((prev) => ({
                      ...prev,
                      isDecisionMaker: !prev.isDecisionMaker,
                    }))
                  }
                  className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                    formData.isDecisionMaker ? "bg-indigo-600" : "bg-slate-300"
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                      formData.isDecisionMaker
                        ? "translate-x-6"
                        : "translate-x-1"
                    }`}
                  />
                </button>
                <span className="text-sm font-medium text-slate-700">
                  This person is a key decision maker
                </span>
              </div>
            </div>

            {/* Section 2: Company */}
            <div className="mb-8">
              <h2 className="text-lg font-semibold text-slate-900 mb-6 pb-4 border-b border-slate-200">
                Company
              </h2>

              {selectedCompany ? (
                <div className="flex items-center gap-4 p-4 bg-slate-50 border border-slate-200 rounded-lg">
                  <div className="w-10 h-10 bg-indigo-100 rounded-lg flex items-center justify-center flex-shrink-0">
                    <Building2 className="w-5 h-5 text-indigo-600" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-slate-900">
                      {selectedCompany.name}
                    </p>
                    <p className="text-sm text-slate-500">
                      {[selectedCompany.industry, selectedCompany.city]
                        .filter(Boolean)
                        .join(" · ") || "No details"}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleUnlinkCompany}
                    className="p-1.5 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded transition-colors"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              ) : (
                <div className="relative" ref={dropdownRef}>
                  <div className="relative">
                    <SearchIcon className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                    <input
                      type="text"
                      placeholder="Search for a company to link..."
                      value={companySearchInput}
                      onChange={(e) => handleCompanySearch(e.target.value)}
                      className="w-full pl-10 pr-4 py-2.5 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-600 focus:border-transparent"
                    />
                    {searchingCompany && (
                      <div className="absolute right-4 top-1/2 -translate-y-1/2">
                        <div className="w-4 h-4 border-2 border-indigo-600 border-t-transparent rounded-full animate-spin" />
                      </div>
                    )}
                  </div>

                  {showCompanyDropdown && (
                    <div className="absolute z-10 w-full mt-1 bg-white border border-slate-200 rounded-lg shadow-lg max-h-60 overflow-y-auto">
                      {companyResults.length > 0 ? (
                        companyResults.map((company) => (
                          <button
                            key={company.id}
                            type="button"
                            onClick={() => handleSelectCompany(company)}
                            className="w-full text-left px-4 py-3 hover:bg-slate-50 border-b border-slate-100 last:border-b-0 transition-colors"
                          >
                            <p className="font-medium text-slate-900">
                              {company.name}
                            </p>
                            <p className="text-sm text-slate-500">
                              {[
                                company.tradingName &&
                                  company.tradingName !== company.name
                                  ? company.tradingName
                                  : null,
                                company.industry,
                                company.city,
                              ]
                                .filter(Boolean)
                                .join(" · ")}
                            </p>
                          </button>
                        ))
                      ) : (
                        <div className="px-4 py-6 text-center">
                          <p className="text-sm text-slate-500 mb-3">
                            No companies found
                          </p>
                          <button
                            type="button"
                            onClick={() =>
                              window.open("/companies/new", "_blank")
                            }
                            className="inline-flex items-center gap-1.5 text-sm text-indigo-600 hover:text-indigo-700 font-medium"
                          >
                            Create new company
                            <ExternalLink className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Section 3: Contact Information */}
            <div className="mb-8">
              <h2 className="text-lg font-semibold text-slate-900 mb-6 pb-4 border-b border-slate-200">
                Contact Information
              </h2>

              <div className="mb-6">
                <label className={labelClass}>Email</label>
                <input
                  type="email"
                  name="email"
                  value={formData.email}
                  onChange={handleChange}
                  placeholder="work@company.com"
                  className={inputClass}
                />
              </div>

              <div className="grid grid-cols-2 gap-6 mb-6">
                <div>
                  <label className={labelClass}>Mobile</label>
                  <input
                    type="tel"
                    name="mobile"
                    value={formData.mobile}
                    onChange={handleChange}
                    placeholder="+44 7..."
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass}>Direct Phone</label>
                  <input
                    type="tel"
                    name="directPhone"
                    value={formData.directPhone}
                    onChange={handleChange}
                    placeholder="+44 20..."
                    className={inputClass}
                  />
                </div>
              </div>

              <div>
                <label className={labelClass}>LinkedIn</label>
                <div className="flex gap-2">
                  <input
                    type="url"
                    name="linkedIn"
                    value={formData.linkedIn}
                    onChange={handleChange}
                    placeholder="https://linkedin.com/in/..."
                    className={`${inputClass} flex-1`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowLinkedInFinder(true)}
                    disabled={!formData.firstName || !formData.lastName}
                    className="px-4 py-2.5 bg-[#0077B5] text-white rounded-lg hover:bg-[#005f8f] transition-colors font-medium text-sm disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-1.5 flex-shrink-0"
                    title={!formData.firstName || !formData.lastName ? "Enter first and last name first" : "Search LinkedIn for this contact"}
                  >
                    <SearchIcon className="w-4 h-4" />
                    Find
                  </button>
                </div>
                {formData.linkedIn && (
                  <a
                    href={formData.linkedIn}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs text-[#0077B5] hover:underline mt-1.5 font-medium"
                  >
                    <ExternalLink className="w-3 h-3" />
                    View profile
                  </a>
                )}
              </div>
            </div>

            {/* Actions */}
            <div className="flex gap-4 pt-4 border-t border-slate-200">
              <button
                type="submit"
                disabled={loading || !formData.firstName || !formData.lastName}
                className="px-6 py-2.5 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors font-medium disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {loading ? "Creating..." : "Create Contact"}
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

      {/* LinkedIn Finder Panel */}
      <LinkedInFinder
        open={showLinkedInFinder}
        onClose={() => setShowLinkedInFinder(false)}
        onSelect={(url) => {
          setFormData((prev) => ({ ...prev, linkedIn: url }));
          setShowLinkedInFinder(false);
        }}
        firstName={formData.firstName}
        lastName={formData.lastName}
        company={selectedCompany?.name}
        jobTitle={formData.jobTitle}
      />
    </div>
  );
}
