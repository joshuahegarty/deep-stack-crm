"use client";

import { useEffect, useState } from "react";
import PageHeader from "@/components/page-header";

interface PipelineStage {
  id: string;
  name: string;
  order: number;
  isWon: boolean;
  isLost: boolean;
}

export default function SettingsPage() {
  const [stages, setStages] = useState<PipelineStage[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchStages = async () => {
      try {
        const res = await fetch("/api/pipeline-stages");
        if (!res.ok) throw new Error("Failed to fetch pipeline stages");
        const data = await res.json();
        setStages(data.sort((a: PipelineStage, b: PipelineStage) => a.order - b.order));
      } catch (err) {
        setError(err instanceof Error ? err.message : "An error occurred");
      } finally {
        setLoading(false);
      }
    };

    fetchStages();
  }, []);

  const getStageTypeLabel = (stage: PipelineStage): string => {
    if (stage.isWon) return "Won";
    if (stage.isLost) return "Lost";
    return "Standard";
  };

  return (
    <div>
      <PageHeader title="Settings" />

      <div className="p-8">
        <div className="max-w-4xl">
          {/* Pipeline Stages Section */}
          <div className="bg-white rounded-lg border border-slate-200 p-8 mb-6">
            <h2 className="text-xl font-semibold text-slate-900 mb-6">
              Pipeline Stages
            </h2>

            {loading ? (
              <div className="space-y-2">
                {[...Array(4)].map((_, i) => (
                  <div
                    key={i}
                    className="h-12 bg-slate-200 rounded animate-pulse"
                  />
                ))}
              </div>
            ) : error ? (
              <div className="bg-red-50 border border-red-200 rounded-lg p-4 text-red-800">
                {error}
              </div>
            ) : stages.length > 0 ? (
              <div className="space-y-2">
                {stages.map((stage) => (
                  <div
                    key={stage.id}
                    className="flex items-center justify-between p-4 bg-slate-50 rounded-lg border border-slate-200"
                  >
                    <div className="flex items-center gap-4">
                      <div className="flex-shrink-0">
                        <span className="inline-flex items-center justify-center h-8 w-8 rounded-full bg-indigo-600 text-white text-sm font-semibold">
                          {stage.order}
                        </span>
                      </div>
                      <div>
                        <h3 className="text-sm font-semibold text-slate-900">
                          {stage.name}
                        </h3>
                        <p className="text-xs text-slate-500">
                          Type: {getStageTypeLabel(stage)}
                        </p>
                      </div>
                    </div>
                    <button className="px-3 py-1 text-sm text-indigo-600 hover:text-indigo-700 font-medium">
                      Edit
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-slate-600 text-center py-8">
                No pipeline stages configured
              </p>
            )}
          </div>

          {/* General Settings Section */}
          <div className="bg-white rounded-lg border border-slate-200 p-8">
            <h2 className="text-xl font-semibold text-slate-900 mb-6">
              General Settings
            </h2>

            <div className="space-y-6">
              <div>
                <h3 className="text-sm font-semibold text-slate-700 mb-2">
                  Organisation Details
                </h3>
                <p className="text-slate-600 text-sm">
                  Configure your organisation name, logo, and branding settings.
                  <br />
                  <span className="text-slate-500">Coming soon</span>
                </p>
              </div>

              <div className="border-t border-slate-200 pt-6">
                <h3 className="text-sm font-semibold text-slate-700 mb-2">
                  User Management
                </h3>
                <p className="text-slate-600 text-sm">
                  Manage team members, roles, and permissions.
                  <br />
                  <span className="text-slate-500">Coming soon</span>
                </p>
              </div>

              <div className="border-t border-slate-200 pt-6">
                <h3 className="text-sm font-semibold text-slate-700 mb-2">
                  Integrations
                </h3>
                <p className="text-slate-600 text-sm">
                  Connect third-party tools and services to Deep CRM.
                  <br />
                  <span className="text-slate-500">Coming soon</span>
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
