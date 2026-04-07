"use client";

import { useEffect, useState } from "react";
import { useRouter, useParams } from "next/navigation";
import PageHeader from "@/components/page-header";
import { ChevronLeft, Globe, MapPin, Phone } from "lucide-react";
import { format } from "date-fns";

interface Company {
  id: string;
  name: string;
  website?: string;
  industry?: string;
  size?: "SOLE_TRADER" | "SMALL" | "MEDIUM" | "LARGE" | "ENTERPRISE";
  address?: string;
  city?: string;
  postcode?: string;
  country?: string;
  phone?: string;
  description?: string;
  createdAt: string;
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
      SOLE_TRADER: "Sole Trader",
      SMALL: "2-10 employees",
      MEDIUM: "11-50 employees",
      LARGE: "51-200 employees",
      ENTERPRISE: "200+ employees",
    };
    return labels[size || ""] || "-";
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

        <div className="max-w-4xl">
          {/* Overview Card */}
          <div className="bg-white rounded-lg border border-slate-200 p-8 mb-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              {/* Left Column */}
              <div>
                <h3 className="text-sm font-semibold text-slate-700 uppercase tracking-wide mb-4">
                  Company Information
                </h3>
                <div className="space-y-4">
                  {company.website && (
                    <div className="flex items-start gap-3">
                      <Globe className="w-5 h-5 text-slate-400 mt-0.5 flex-shrink-0" />
                      <div>
                        <p className="text-sm text-slate-600">Website</p>
                        <a
                          href={company.website}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-base font-medium text-indigo-600 hover:text-indigo-700"
                        >
                          {company.website}
                        </a>
                      </div>
                    </div>
                  )}

                  {company.phone && (
                    <div className="flex items-start gap-3">
                      <Phone className="w-5 h-5 text-slate-400 mt-0.5 flex-shrink-0" />
                      <div>
                        <p className="text-sm text-slate-600">Phone</p>
                        <a
                          href={`tel:${company.phone}`}
                          className="text-base font-medium text-indigo-600 hover:text-indigo-700"
                        >
                          {company.phone}
                        </a>
                      </div>
                    </div>
                  )}

                  {(company.address ||
                    company.city ||
                    company.postcode) && (
                    <div className="flex items-start gap-3">
                      <MapPin className="w-5 h-5 text-slate-400 mt-0.5 flex-shrink-0" />
                      <div>
                        <p className="text-sm text-slate-600">Address</p>
                        <p className="text-base font-medium text-slate-900">
                          {company.address && (
                            <>
                              {company.address}
                              <br />
                            </>
                          )}
                          {company.city &&
                            company.postcode && (
                            <>
                              {company.city} {company.postcode}
                              <br />
                            </>
                          )}
                          {company.country}
                        </p>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Right Column */}
              <div>
                <h3 className="text-sm font-semibold text-slate-700 uppercase tracking-wide mb-4">
                  Details
                </h3>
                <div className="space-y-4">
                  {company.industry && (
                    <div>
                      <p className="text-sm text-slate-600">Industry</p>
                      <p className="text-base font-medium text-slate-900">
                        {company.industry}
                      </p>
                    </div>
                  )}

                  {company.size && (
                    <div>
                      <p className="text-sm text-slate-600">Company Size</p>
                      <p className="text-base font-medium text-slate-900">
                        {getSizeLabel(company.size)}
                      </p>
                    </div>
                  )}

                  <div>
                    <p className="text-sm text-slate-600">Created</p>
                    <p className="text-base font-medium text-slate-900">
                      {format(new Date(company.createdAt), "dd MMMM yyyy")}
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {company.description && (
              <div className="mt-8 pt-8 border-t border-slate-200">
                <h3 className="text-sm font-semibold text-slate-700 uppercase tracking-wide mb-3">
                  Description
                </h3>
                <p className="text-slate-700">{company.description}</p>
              </div>
            )}
          </div>

          {/* Contacts, Deals, Activities Sections */}
          <div className="bg-white rounded-lg border border-slate-200 p-8 mb-6">
            <h3 className="text-lg font-semibold text-slate-900 mb-4">
              Contacts
            </h3>
            <p className="text-slate-600 text-center py-8">
              No contacts yet
            </p>
          </div>

          <div className="bg-white rounded-lg border border-slate-200 p-8 mb-6">
            <h3 className="text-lg font-semibold text-slate-900 mb-4">Deals</h3>
            <p className="text-slate-600 text-center py-8">No deals yet</p>
          </div>

          <div className="bg-white rounded-lg border border-slate-200 p-8">
            <h3 className="text-lg font-semibold text-slate-900 mb-4">
              Activities
            </h3>
            <p className="text-slate-600 text-center py-8">
              No activities yet
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
