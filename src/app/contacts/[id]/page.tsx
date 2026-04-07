"use client";

import { useEffect, useState } from "react";
import { useRouter, useParams } from "next/navigation";
import PageHeader from "@/components/page-header";
import Badge from "@/components/badge";
import { ChevronLeft, Mail, Phone, Briefcase, Building2 } from "lucide-react";
import { format } from "date-fns";

interface Contact {
  id: string;
  firstName: string;
  lastName: string;
  email?: string;
  phone?: string;
  jobTitle?: string;
  status: "ACTIVE" | "INACTIVE" | "LEAD" | "CUSTOMER" | "CHURNED";
  source?: string;
  company?: { id: string; name: string } | null;
  createdAt: string;
}

export default function ContactDetailPage() {
  const router = useRouter();
  const params = useParams();
  const contactId = params.id as string;

  const [contact, setContact] = useState<Contact | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchContact = async () => {
      try {
        const res = await fetch(`/api/contacts/${contactId}`);
        if (!res.ok) throw new Error("Failed to fetch contact");
        const data = await res.json();
        setContact(data);
      } catch (err) {
        setError(err instanceof Error ? err.message : "An error occurred");
      } finally {
        setLoading(false);
      }
    };

    fetchContact();
  }, [contactId]);

  const getStatusVariant = (
    status: Contact["status"]
  ): "success" | "warning" | "error" | "info" | "neutral" => {
    const variants: Record<Contact["status"], "success" | "warning" | "error" | "info" | "neutral"> = {
      ACTIVE: "success",
      INACTIVE: "neutral",
      LEAD: "warning",
      CUSTOMER: "success",
      CHURNED: "error",
    };
    return variants[status];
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
      <PageHeader title={`${contact.firstName} ${contact.lastName}`} />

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
                  Contact Information
                </h3>
                <div className="space-y-4">
                  {contact.email && (
                    <div className="flex items-start gap-3">
                      <Mail className="w-5 h-5 text-slate-400 mt-0.5 flex-shrink-0" />
                      <div>
                        <p className="text-sm text-slate-600">Email</p>
                        <p className="text-base font-medium text-slate-900">
                          {contact.email}
                        </p>
                      </div>
                    </div>
                  )}

                  {contact.phone && (
                    <div className="flex items-start gap-3">
                      <Phone className="w-5 h-5 text-slate-400 mt-0.5 flex-shrink-0" />
                      <div>
                        <p className="text-sm text-slate-600">Phone</p>
                        <p className="text-base font-medium text-slate-900">
                          {contact.phone}
                        </p>
                      </div>
                    </div>
                  )}

                  {contact.jobTitle && (
                    <div className="flex items-start gap-3">
                      <Briefcase className="w-5 h-5 text-slate-400 mt-0.5 flex-shrink-0" />
                      <div>
                        <p className="text-sm text-slate-600">Job Title</p>
                        <p className="text-base font-medium text-slate-900">
                          {contact.jobTitle}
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
                  <div>
                    <p className="text-sm text-slate-600">Status</p>
                    <div className="mt-2">
                      <Badge variant={getStatusVariant(contact.status)}>
                        {contact.status}
                      </Badge>
                    </div>
                  </div>

                  {contact.company && contact.company.id && (
                    <div className="flex items-start gap-3">
                      <Building2 className="w-5 h-5 text-slate-400 mt-0.5 flex-shrink-0" />
                      <div>
                        <p className="text-sm text-slate-600">Company</p>
                        <button
                          onClick={() =>
                            router.push(`/companies/${contact.company!.id}`)
                          }
                          className="text-base font-medium text-indigo-600 hover:text-indigo-700"
                        >
                          {contact.company.name}
                        </button>
                      </div>
                    </div>
                  )}

                  {contact.source && (
                    <div>
                      <p className="text-sm text-slate-600">Source</p>
                      <p className="text-base font-medium text-slate-900">
                        {contact.source}
                      </p>
                    </div>
                  )}

                  <div>
                    <p className="text-sm text-slate-600">Created</p>
                    <p className="text-base font-medium text-slate-900">
                      {format(new Date(contact.createdAt), "dd MMMM yyyy")}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Activities Section */}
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
