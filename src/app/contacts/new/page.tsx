"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { useRouter } from "next/navigation";
import PageHeader from "@/components/page-header";
import { ChevronLeft, X, ExternalLink } from "lucide-react";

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
  isDecisionMaker: boolean;
  companyId: string | null;
  email: string;
  personalEmail: string;
  mobile: string;
  directPhone: string;
  linkedIn: string;
  status: "Lead" | "Active" | "Customer" | "Inactive" | "Churned" | "Do Not Contact";
  source: string;
  ownerId: string;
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
    isDecisionMaker: false,
    companyId: null,
    email: "",
    personalEmail: "",
    mobile: "",
    directPhone: "",
    linkedIn: "",
    status: "Lead",
    source: "",
    ownerId: "550e8400-e29b-41d4-a716-446655440000",
  });

  const [selectedCompany, setSelectedCompany] = useState<Company | null>(null);
  const [companySearchInput, setCompanySearchInput] = useState("");
  const [companyResults, setCompanyResults] = useState<Company[]>([]);
  const [showCompanyDropdown, setShowCompanyDropdown] = useState(false);
  const [searchingCompany, setSearchingCompany] = useState(false);
  const debounceTimer = useRef<NodeJS.Timeout | null>(null);

  // Pre-fill company if params exist (from query string)
  useEffect(() => {
    const params = new URLSearchParams(typeof window !== "undefined" ? window.location.search : "");
    const companyId = params.get("companyId");
    const companyName = params.get("companyName");

    if (companyId && companyName) {
      setSelectedCompany({
        id: companyId,
        name: companyName,
      });
      setFormData((prev) => ({ ...prev, companyId }));
    }
  }, []);

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>
  ) => {
    const { name, type, value } = e.target;

    if (type === "checkbox") {
      const checked = (e.target as HTMLInputElement).checked;
      setFormData((prev) => ({ ...prev, [name]: checked }));
    } else {
      setFormData((prev) => ({ ...prev, [name]: value }));
    }
  };

  const handleCompanySearch = useCallback(async (query: string) => {
    setCompanySearchInput(query);

    if (debounceTimer.current) {
      clearTimeout(debounceTimer.current);
    }

    if (query.trim().length === 0) {
      setCompanyResults([]);
      setShowCompanyDropdown(false);
      return;
    }

    debounceTimer.current = setTimeout(async () => {
      try {
        setSearchingCompany(true);
        const res = await fetch(`/api/companies/search?q=${encodeURIComponent(query)}`);
        if (!res.ok) throw new Error("Failed to search companies");
        const data = await res.json();
        setCompanyResults(data);
        setShowCompanyDropdown(true);
      } catch (err) {
        console.error(err);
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

  const handleCreateNewCompany = () => {
    window.open("/companies/new", "_blank");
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

  return (
    <div>
      <PageHeader title="New Contact" />

      <div className="p-8">
        <div className="max-w-2xl">
          <button
            onClick={() => router.back()}
            className="flex items-center gap-2 text-indigo-600 hover:text-indigo-700 mb-6 font-medium"
          >
            <ChevronLeft className="w-4 h-4" />
            Back
          </button>

          <form onSubmit={handleSubmit} className="bg-white rounded-lg border border-slate-200 p-8">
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
                  <label className="block text-sm font-medium text-slate-700 mb-2">
                    First Name *
                  </label>
                  <input
                    type="text"
                    name="firstName"
                    value={formData.firstName}
                    onChange={handleChange}
                    required
                    className="w-full px-4 py-2.5 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-600 focus:border-transparent"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">
                    Last Name *
                  </label>
                  <input
                    type="text"
                    name="lastName"
                    value={formData.lastName}
                    onChange={handleChange}
                    required
                    className="w-full px-4 py-2.5 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-600 focus:border-transparent"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-6 mb-6">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">
                    Job Title
                  </label>
                  <input
                    type="text"
                    name="jobTitle"
                    value={formData.jobTitle}
                    onChange={handleChange}
                    className="w-full px-4 py-2.5 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-600 focus:border-transparent"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">
                    Department
                  </label>
                  <select
                    name="department"
                    value={formData.department}
                    onChange={handleChange}
                    className="w-full px-4 py-2.5 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-600 focus:border-transparent appearance-none bg-white"
                    style={{
                      backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 12 12'%3E%3Cpath fill='%236b7280' d='M6 9L1 4h10z'/%3E%3C/svg%3E")`,
                      backgroundRepeat: "no-repeat",
                      backgroundPosition: "right 1rem center",
                      paddingRight: "2.5rem",
                    }}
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

              <div className="flex items-center gap-3">
                <input
                  type="checkbox"
                  id="isDecisionMaker"
                  name="isDecisionMaker"
                  checked={formData.isDecisionMaker}
                  onChange={handleChange}
                  className="w-4 h-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-600 cursor-pointer"
                />
                <label htmlFor="isDecisionMaker" className="text-sm font-medium text-slate-700 cursor-pointer">
                  This person is a key decision maker
                </label>
              </div>
            </div>

            {/* Section 2: Company - THE KEY LINKING SECTION */}
            <div className="mb-8">
              <h2 className="text-lg font-semibold text-slate-900 mb-6 pb-4 border-b border-slate-200">
                Company
              </h2>

              {selectedCompany ? (
                <div className="mb-6 p-4 bg-slate-50 border border-slate-300 rounded-lg flex items-center justify-between">
                  <div>
                    <p className="font-medium text-slate-900">{selectedCompany.name}</p>
                    {selectedCompany.industry && (
                      <p className="text-sm text-slate-600 mt-1">{selectedCompany.industry}</p>
                    )}
                    {selectedCompany.city && (
                      <p className="text-sm text-slate-600">{selectedCompany.city}</p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={handleUnlinkCompany}
                    className="p-1.5 hover:bg-slate-200 rounded transition-colors text-slate-600"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
              ) : (
                <div className="mb-6 relative">
                  <label className="block text-sm font-medium text-slate-700 mb-2">
                    Link to Company
                  </label>
                  <input
                    type="text"
                    placeholder="Search company name..."
                    value={companySearchInput}
                    onChange={(e) => handleCompanySearch(e.target.value)}
                    onFocus={() => {
                      if (companyResults.length > 0) {
                        setShowCompanyDropdown(true);
                      }
                    }}
                    className="w-full px-4 py-2.5 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-600 focus:border-transparent"
                  />

                  {showCompanyDropdown && (
                    <div className="absolute top-full left-0 right-0 mt-1 bg-white border border-slate-300 rounded-lg shadow-lg z-10 max-h-64 overflow-y-auto">
                      {searchingCompany ? (
                        <div className="p-4 text-center text-slate-500 text-sm">
                          Searching...
                        </div>
                      ) : companyResults.length > 0 ? (
                        companyResults.map((company) => (
                          <button
                            key={company.id}
                            type="button"
                            onClick={() => handleSelectCompany(company)}
                            className="w-full text-left px-4 py-3 hover:bg-slate-50 border-b border-slate-100 last:border-b-0 transition-colors"
                          >
                            <p className="font-medium text-slate-900">{company.name}</p>
                            {company.tradingName && company.tradingName !== company.name && (
                              <p className="text-sm text-slate-500">{company.tradingName}</p>
                            )}
                            {company.city && (
                              <p className="text-sm text-slate-500">{company.city}</p>
                            )}
                          </button>
                        ))
                      ) : (
                        <div className="p-4">
                          <p className="text-sm text-slate-600 mb-3">No companies found</p>
                          <button
                            type="button"
                            onClick={handleCreateNewCompany}
                            className="text-sm text-indigo-600 hover:text-indigo-700 font-medium flex items-center gap-1"
                          >
                            <ExternalLink className="w-4 h-4" />
                            Create new company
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
                <label className="block text-sm font-medium text-slate-700 mb-2">
                  Work Email
                </label>
                <input
                  type="email"
                  name="email"
                  value={formData.email}
                  onChange={handleChange}
                  className="w-full px-4 py-2.5 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-600 focus:border-transparent"
                />
              </div>

              <div className="mb-6">
                <label className="block text-sm font-medium text-slate-700 mb-2">
                  Personal Email
                </label>
                <input
                  type="email"
                  name="personalEmail"
                  value={formData.personalEmail}
                  onChange={handleChange}
                  className="w-full px-4 py-2.5 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-600 focus:border-transparent"
                />
                <p className="text-xs text-slate-500 mt-2">Alternative email address</p>
              </div>

              <div className="grid grid-cols-2 gap-6 mb-6">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">
                    Mobile
                  </label>
                  <input
                    type="tel"
                    name="mobile"
                    value={formData.mobile}
                    onChange={handleChange}
                    placeholder="+44 7..."
                    className="w-full px-4 py-2.5 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-600 focus:border-transparent"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">
                    Direct Phone
                  </label>
                  <input
                    type="tel"
                    name="directPhone"
                    value={formData.directPhone}
                    onChange={handleChange}
                    placeholder="+44 20..."
                    className="w-full px-4 py-2.5 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-600 focus:border-transparent"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">
                  LinkedIn
                </label>
                <input
                  type="url"
                  name="linkedIn"
                  value={formData.linkedIn}
                  onChange={handleChange}
                  placeholder="https://linkedin.com/in/..."
                  className="w-full px-4 py-2.5 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-600 focus:border-transparent"
                />
              </div>
            </div>

            {/* Section 4: CRM Details */}
            <div className="mb-8">
              <h2 className="text-lg font-semibold text-slate-900 mb-6 pb-4 border-b border-slate-200">
                CRM Details
              </h2>

              <div className="grid grid-cols-2 gap-6 mb-6">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">
                    Status
                  </label>
                  <select
                    name="status"
                    value={formData.status}
                    onChange={handleChange}
                    className="w-full px-4 py-2.5 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-600 focus:border-transparent appearance-none bg-white"
                    style={{
                      backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 12 12'%3E%3Cpath fill='%236b7280' d='M6 9L1 4h10z'/%3E%3C/svg%3E")`,
                      backgroundRepeat: "no-repeat",
                      backgroundPosition: "right 1rem center",
                      paddingRight: "2.5rem",
                    }}
                  >
                    <option value="Lead">Lead (Amber)</option>
                    <option value="Active">Active (Green)</option>
                    <option value="Customer">Customer (Green)</option>
                    <option value="Inactive">Inactive (Grey)</option>
                    <option value="Churned">Churned (Red)</option>
                    <option value="Do Not Contact">Do Not Contact (Red)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">
                    Lead Source
                  </label>
                  <select
                    name="source"
                    value={formData.source}
                    onChange={handleChange}
                    className="w-full px-4 py-2.5 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-600 focus:border-transparent appearance-none bg-white"
                    style={{
                      backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 12 12'%3E%3Cpath fill='%236b7280' d='M6 9L1 4h10z'/%3E%3C/svg%3E")`,
                      backgroundRepeat: "no-repeat",
                      backgroundPosition: "right 1rem center",
                      paddingRight: "2.5rem",
                    }}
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

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">
                  Owner
                </label>
                <div className="w-full px-4 py-2.5 border border-slate-300 rounded-lg bg-slate-50 text-slate-600">
                  Admin User
                </div>
              </div>
            </div>

            {/* Submit Buttons */}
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
                className="px-6 py-2.5 border border-slate-300 text-slate-700 rounded-lg hover:bg-slate-50 transition-colours font-medium"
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
