"use client";

import { useEffect, useState } from "react";
import { useRouter, useParams } from "next/navigation";
import PageHeader from "@/components/page-header";
import Badge from "@/components/badge";
import { ChevronLeft, Building2, DollarSign, Target } from "lucide-react";
import { format } from "date-fns";

interface Deal {
  id: string;
  title: string;
  value?: number;
  currency: string;
  probability?: number;
  expectedCloseDate?: string;
  closedAt?: string;
  description?: string;
  stageId: string;
  stage: { id: string; name: string; isWon: boolean; isLost: boolean };
  company?: { id: string; name: string } | null;
  owner: { name: string };
  createdAt: string;
}

interface PipelineStage {
  id: string;
  name: string;
}

export default function DealDetailPage() {
  const router = useRouter();
  const params = useParams();
  const dealId = params.id as string;

  const [deal, setDeal] = useState<Deal | null>(null);
  const [stages, setStages] = useState<PipelineStage[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [updatingStage, setUpdatingStage] = useState(false);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [dealRes, stagesRes] = await Promise.all([
          fetch(`/api/deals/${dealId}`),
          fetch("/api/pipeline-stages"),
        ]);

        if (!dealRes.ok || !stagesRes.ok) throw new Error("Failed to fetch");

        const dealData = await dealRes.json();
        const stagesData = await stagesRes.json();

        setDeal({
          ...dealData,
          value: dealData.value ? parseFloat(String(dealData.value)) : undefined,
        });
        setStages(stagesData);
      } catch (err) {
        setError(err instanceof Error ? err.message : "An error occurred");
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [dealId]);

  const handleStageChange = async (newStageId: string) => {
    if (!deal) return;

    setUpdatingStage(true);
    try {
      const res = await fetch(`/api/deals/${dealId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ stageId: newStageId }),
      });

      if (!res.ok) throw new Error("Failed to update stage");

      const newStage = stages.find((s) => s.id === newStageId);
      if (newStage) {
        setDeal({
          ...deal,
          stageId: newStageId,
          stage: { ...newStage, isWon: newStage.id === newStageId ? false : deal.stage.isWon, isLost: false },
        });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update stage");
    } finally {
      setUpdatingStage(false);
    }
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

  if (error || !deal) {
    return (
      <div className="p-8">
        <div className="bg-red-50 border border-red-200 rounded-lg p-4 text-red-800">
          {error || "Deal not found"}
        </div>
      </div>
    );
  }

  const getStageVariant = (stage: Deal["stage"]): "success" | "warning" | "error" | "info" | "neutral" => {
    if (stage.isWon) return "success";
    if (stage.isLost) return "error";
    return "info";
  };

  return (
    <div>
      <PageHeader title={deal.title} />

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
                  Deal Information
                </h3>
                <div className="space-y-4">
                  {deal.value && (
                    <div className="flex items-start gap-3">
                      <DollarSign className="w-5 h-5 text-slate-400 mt-0.5 flex-shrink-0" />
                      <div>
                        <p className="text-sm text-slate-600">Value</p>
                        <p className="text-base font-medium text-slate-900">
                          {deal.currency} £
                          {deal.value.toLocaleString("en-GB", {
                            minimumFractionDigits: 0,
                            maximumFractionDigits: 2,
                          })}
                        </p>
                      </div>
                    </div>
                  )}

                  {deal.probability !== undefined && (
                    <div className="flex items-start gap-3">
                      <Target className="w-5 h-5 text-slate-400 mt-0.5 flex-shrink-0" />
                      <div>
                        <p className="text-sm text-slate-600">Probability</p>
                        <p className="text-base font-medium text-slate-900">
                          {deal.probability}%
                        </p>
                      </div>
                    </div>
                  )}

                  {deal.company && deal.company.id && (
                    <div className="flex items-start gap-3">
                      <Building2 className="w-5 h-5 text-slate-400 mt-0.5 flex-shrink-0" />
                      <div>
                        <p className="text-sm text-slate-600">Company</p>
                        <button
                          onClick={() =>
                            router.push(`/companies/${deal.company!.id}`)
                          }
                          className="text-base font-medium text-indigo-600 hover:text-indigo-700"
                        >
                          {deal.company.name}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Right Column */}
              <div>
                <h3 className="text-sm font-semibold text-slate-700 uppercase tracking-wide mb-4">
                  Stage & Timeline
                </h3>
                <div className="space-y-4">
                  <div>
                    <p className="text-sm text-slate-600 mb-2">Current Stage</p>
                    <select
                      value={deal.stageId}
                      onChange={(e) => handleStageChange(e.target.value)}
                      disabled={updatingStage}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-600 disabled:opacity-50"
                    >
                      {stages.map((stage) => (
                        <option key={stage.id} value={stage.id}>
                          {stage.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  {deal.expectedCloseDate && (
                    <div>
                      <p className="text-sm text-slate-600">Expected Close</p>
                      <p className="text-base font-medium text-slate-900">
                        {format(
                          new Date(deal.expectedCloseDate),
                          "dd MMMM yyyy"
                        )}
                      </p>
                    </div>
                  )}

                  <div>
                    <p className="text-sm text-slate-600">Created</p>
                    <p className="text-base font-medium text-slate-900">
                      {format(new Date(deal.createdAt), "dd MMMM yyyy")}
                    </p>
                  </div>

                  <div>
                    <p className="text-sm text-slate-600">Owner</p>
                    <p className="text-base font-medium text-slate-900">
                      {deal.owner.name}
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {deal.description && (
              <div className="mt-8 pt-8 border-t border-slate-200">
                <h3 className="text-sm font-semibold text-slate-700 uppercase tracking-wide mb-3">
                  Description
                </h3>
                <p className="text-slate-700">{deal.description}</p>
              </div>
            )}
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
