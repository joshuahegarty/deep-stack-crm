"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import PageHeader from "@/components/page-header";
import { Plus } from "lucide-react";

interface Deal {
  id: string;
  title: string;
  value?: number;
  probability?: number;
  stageId: string;
  stage: { id: string; name: string; isWon: boolean; isLost: boolean };
  company?: { name: string };
  owner: { name: string };
}

interface Stage {
  id: string;
  name: string;
  order: number;
  isWon: boolean;
  isLost: boolean;
  colour: string;
}

export default function DealsPage() {
  const router = useRouter();
  const [deals, setDeals] = useState<Record<string, Deal[]>>({});
  const [stages, setStages] = useState<Stage[]>([]);
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState<"kanban" | "list">("kanban");
  const [draggedDeal, setDraggedDeal] = useState<Deal | null>(null);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [dealsRes, stagesRes] = await Promise.all([
          fetch("/api/deals?grouped=true"),
          fetch("/api/pipeline-stages"),
        ]);

        if (!dealsRes.ok || !stagesRes.ok) throw new Error("Failed to fetch");

        const dealsData = await dealsRes.json();
        const stagesData = await stagesRes.json();

        // Transform deals response into Deal format
        const transformedDeals: Record<string, Deal[]> = {};
        Object.entries(dealsData).forEach(([stageId, stageData]: [string, any]) => {
          transformedDeals[stageId] = stageData.deals.map((deal: any) => ({
            id: deal.id,
            title: deal.title,
            value: deal.value ? parseFloat(String(deal.value)) : undefined,
            probability: deal.probability,
            stageId: deal.stageId,
            stage: deal.stage,
            company: deal.company,
            owner: deal.owner,
          }));
        });

        setDeals(transformedDeals);
        setStages(stagesData);
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, []);

  const handleDragStart = (deal: Deal) => {
    setDraggedDeal(deal);
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
  };

  const handleDrop = async (stageId: string) => {
    if (!draggedDeal || draggedDeal.stageId === stageId) {
      setDraggedDeal(null);
      return;
    }

    try {
      const res = await fetch(`/api/deals/${draggedDeal.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ stageId }),
      });

      if (!res.ok) throw new Error("Failed to update deal");

      // Update local state
      const oldStageId = draggedDeal.stageId;
      setDeals((prev) => {
        const newDeals = { ...prev };
        newDeals[oldStageId] = newDeals[oldStageId].filter(
          (d) => d.id !== draggedDeal.id
        );
        draggedDeal.stageId = stageId;
        draggedDeal.stage = stages.find((s) => s.id === stageId)!;
        newDeals[stageId] = [...(newDeals[stageId] || []), draggedDeal];
        return newDeals;
      });
    } catch (err) {
      console.error(err);
    } finally {
      setDraggedDeal(null);
    }
  };

  const getBorderColor = (deal: Deal): string => {
    if (deal.stage.isWon) return "border-l-4 border-l-green-600";
    if (deal.stage.isLost) return "border-l-4 border-l-red-600";
    return "border-l-4 border-l-indigo-600";
  };

  if (loading) {
    return (
      <div className="p-8">
        <div className="h-12 bg-slate-200 rounded animate-pulse" />
      </div>
    );
  }

  const sortedStages = [...stages].sort((a, b) => a.order - b.order);

  return (
    <div>
      <PageHeader
        title="Deals"
        action={
          <div className="flex items-center gap-4">
            <div className="flex gap-2 bg-slate-200 p-1 rounded-lg">
              <button
                onClick={() => setViewMode("kanban")}
                className={`px-3 py-1 rounded transition-colors text-sm font-medium ${
                  viewMode === "kanban"
                    ? "bg-white text-indigo-600"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Kanban
              </button>
              <button
                onClick={() => setViewMode("list")}
                className={`px-3 py-1 rounded transition-colors text-sm font-medium ${
                  viewMode === "list"
                    ? "bg-white text-indigo-600"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                List
              </button>
            </div>
            <button
              onClick={() => router.push("/deals/new")}
              className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors font-medium"
            >
              <Plus className="w-4 h-4" />
              Add Deal
            </button>
          </div>
        }
      />

      <div className="p-8">
        {viewMode === "kanban" ? (
          // Kanban View
          <div className="overflow-x-auto">
            <div className="flex gap-6 pb-4 min-w-full">
              {sortedStages.map((stage) => (
                <div
                  key={stage.id}
                  className="flex-shrink-0 w-80 bg-slate-100 rounded-lg p-4"
                >
                  <div className="mb-4">
                    <h3 className="font-semibold text-slate-900">
                      {stage.name}
                    </h3>
                    <p className="text-sm text-slate-600">
                      {deals[stage.id]?.length || 0} deals
                    </p>
                  </div>

                  <div
                    onDragOver={handleDragOver}
                    onDrop={() => handleDrop(stage.id)}
                    className="space-y-3 min-h-96"
                  >
                    {deals[stage.id]?.map((deal) => (
                      <div
                        key={deal.id}
                        draggable
                        onDragStart={() => handleDragStart(deal)}
                        onClick={() => router.push(`/deals/${deal.id}`)}
                        className={`bg-white rounded-lg p-4 cursor-move hover:shadow-md transition-shadow ${getBorderColor(
                          deal
                        )}`}
                      >
                        <h4 className="font-semibold text-slate-900 text-sm mb-2">
                          {deal.title}
                        </h4>
                        {deal.company && (
                          <p className="text-xs text-slate-600 mb-2">
                            {deal.company.name}
                          </p>
                        )}
                        <div className="flex items-center justify-between">
                          {deal.value && (
                            <p className="text-sm font-semibold text-slate-900">
                              £{deal.value.toLocaleString("en-GB")}
                            </p>
                          )}
                          {deal.probability && (
                            <p className="text-xs bg-indigo-100 text-indigo-800 px-2 py-1 rounded">
                              {deal.probability}%
                            </p>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : (
          // List View
          <div className="bg-white rounded-lg border border-slate-200 overflow-hidden">
            <table className="w-full">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50">
                  <th className="px-6 py-3 text-left text-sm font-semibold text-slate-900">
                    Title
                  </th>
                  <th className="px-6 py-3 text-left text-sm font-semibold text-slate-900">
                    Company
                  </th>
                  <th className="px-6 py-3 text-left text-sm font-semibold text-slate-900">
                    Value
                  </th>
                  <th className="px-6 py-3 text-left text-sm font-semibold text-slate-900">
                    Stage
                  </th>
                  <th className="px-6 py-3 text-left text-sm font-semibold text-slate-900">
                    Probability
                  </th>
                </tr>
              </thead>
              <tbody>
                {sortedStages.map((stage) =>
                  deals[stage.id]?.map((deal) => (
                    <tr
                      key={deal.id}
                      onClick={() => router.push(`/deals/${deal.id}`)}
                      className="border-b border-slate-200 hover:bg-slate-50 cursor-pointer transition-colors"
                    >
                      <td className="px-6 py-4 text-sm text-slate-900 font-medium">
                        {deal.title}
                      </td>
                      <td className="px-6 py-4 text-sm text-slate-600">
                        {deal.company?.name || "-"}
                      </td>
                      <td className="px-6 py-4 text-sm text-slate-900 font-medium">
                        {deal.value
                          ? `£${deal.value.toLocaleString("en-GB")}`
                          : "-"}
                      </td>
                      <td className="px-6 py-4 text-sm text-slate-600">
                        {stage.name}
                      </td>
                      <td className="px-6 py-4 text-sm">
                        {deal.probability && (
                          <span className="bg-indigo-100 text-indigo-800 px-2 py-1 rounded text-xs font-medium">
                            {deal.probability}%
                          </span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
