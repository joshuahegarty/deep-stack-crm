"use client";

import { useEffect, useState, useRef, useCallback } from "react";
import { useRouter } from "next/navigation";
import PageHeader from "@/components/page-header";
import { Plus, GripVertical, Building2, ChevronLeft, ChevronRight } from "lucide-react";

interface Deal {
  id: string;
  title: string;
  value?: number;
  probability?: number;
  stageId: string;
  stage: { id: string; name: string; isWon: boolean; isLost: boolean };
  company?: { id: string; name: string } | null;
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
  const [draggedDeal, setDraggedDeal] = useState<Deal | null>(null);
  const [dragOverStage, setDragOverStage] = useState<string | null>(null);
  const [updating, setUpdating] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [dealsRes, stagesRes] = await Promise.all([
          fetch("/api/deals?grouped=true"),
          fetch("/api/pipeline-stages"),
        ]);

        if (!dealsRes.ok || !stagesRes.ok) throw new Error("Failed to fetch");

        const dealsData = await dealsRes.json();
        const stagesData: Stage[] = await stagesRes.json();

        // Build deals map ensuring every stage has an entry
        const transformedDeals: Record<string, Deal[]> = {};
        stagesData.forEach((stage) => {
          transformedDeals[stage.id] = [];
        });

        Object.entries(dealsData).forEach(
          ([stageId, stageData]: [string, unknown]) => {
            const typed = stageData as { deals: Array<Record<string, unknown>> };
            transformedDeals[stageId] = typed.deals.map((deal) => ({
              id: deal.id as string,
              title: deal.title as string,
              value: deal.value
                ? parseFloat(String(deal.value))
                : undefined,
              probability: deal.probability as number | undefined,
              stageId: deal.stageId as string,
              stage: deal.stage as Deal["stage"],
              company: deal.company as Deal["company"],
              owner: deal.owner as Deal["owner"],
            }));
          }
        );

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

  // ─── Drag & Drop ────────────────────────────────────────────────────────────

  const handleDragStart = (e: React.DragEvent, deal: Deal) => {
    setDraggedDeal(deal);
    e.dataTransfer.effectAllowed = "move";
    // Make the ghost slightly transparent
    if (e.currentTarget instanceof HTMLElement) {
      e.currentTarget.style.opacity = "0.5";
    }
  };

  const handleDragEnd = (e: React.DragEvent) => {
    if (e.currentTarget instanceof HTMLElement) {
      e.currentTarget.style.opacity = "1";
    }
    setDraggedDeal(null);
    setDragOverStage(null);
  };

  const handleDragOver = (e: React.DragEvent, stageId: string) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
    if (dragOverStage !== stageId) {
      setDragOverStage(stageId);
    }
  };

  const handleDragLeave = (e: React.DragEvent) => {
    // Only clear if we actually left the column (not just entered a child)
    const relatedTarget = e.relatedTarget as HTMLElement | null;
    const currentTarget = e.currentTarget as HTMLElement;
    if (!relatedTarget || !currentTarget.contains(relatedTarget)) {
      setDragOverStage(null);
    }
  };

  const handleDrop = async (e: React.DragEvent, stageId: string) => {
    e.preventDefault();
    setDragOverStage(null);

    if (!draggedDeal || draggedDeal.stageId === stageId) {
      setDraggedDeal(null);
      return;
    }

    const dealToMove = draggedDeal;
    const oldStageId = dealToMove.stageId;
    const newStage = stages.find((s) => s.id === stageId);

    // Optimistic update
    setDeals((prev) => {
      const updated = { ...prev };
      updated[oldStageId] = updated[oldStageId].filter(
        (d) => d.id !== dealToMove.id
      );
      const movedDeal = {
        ...dealToMove,
        stageId,
        stage: newStage || dealToMove.stage,
      };
      updated[stageId] = [...(updated[stageId] || []), movedDeal];
      return updated;
    });
    setDraggedDeal(null);
    setUpdating(dealToMove.id);

    try {
      const res = await fetch(`/api/deals/${dealToMove.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ stageId }),
      });

      if (!res.ok) {
        // Revert on failure
        setDeals((prev) => {
          const reverted = { ...prev };
          reverted[stageId] = reverted[stageId].filter(
            (d) => d.id !== dealToMove.id
          );
          reverted[oldStageId] = [
            ...reverted[oldStageId],
            { ...dealToMove, stageId: oldStageId },
          ];
          return reverted;
        });
      }
    } catch {
      // Revert on error
      setDeals((prev) => {
        const reverted = { ...prev };
        reverted[stageId] = reverted[stageId].filter(
          (d) => d.id !== dealToMove.id
        );
        reverted[oldStageId] = [
          ...reverted[oldStageId],
          { ...dealToMove, stageId: oldStageId },
        ];
        return reverted;
      });
    } finally {
      setUpdating(null);
    }
  };

  // ─── Scroll Controls ───────────────────────────────────────────────────────

  const scroll = useCallback((direction: "left" | "right") => {
    if (scrollRef.current) {
      const scrollAmount = 300;
      scrollRef.current.scrollBy({
        left: direction === "left" ? -scrollAmount : scrollAmount,
        behavior: "smooth",
      });
    }
  }, []);

  // ─── Helpers ────────────────────────────────────────────────────────────────

  const getStageTotal = (stageId: string): number => {
    return (deals[stageId] || []).reduce(
      (sum, d) => sum + (d.value || 0),
      0
    );
  };

  const getStageCount = (stageId: string): number => {
    return (deals[stageId] || []).length;
  };

  const getTotalPipelineValue = (): number => {
    return Object.values(deals)
      .flat()
      .reduce((sum, d) => sum + (d.value || 0), 0);
  };

  const getTotalDealCount = (): number => {
    return Object.values(deals).flat().length;
  };

  if (loading) {
    return (
      <div className="p-8">
        <div className="h-12 bg-slate-200 rounded animate-pulse mb-6" />
        <div className="flex gap-4">
          {[...Array(6)].map((_, i) => (
            <div
              key={i}
              className="flex-shrink-0 w-56 h-96 bg-slate-100 rounded-lg animate-pulse"
            />
          ))}
        </div>
      </div>
    );
  }

  const sortedStages = [...stages].sort((a, b) => a.order - b.order);

  return (
    <div className="h-screen flex flex-col">
      <PageHeader
        title="Deals"
        action={
          <button
            onClick={() => router.push("/deals/new")}
            className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors font-medium"
          >
            <Plus className="w-4 h-4" />
            Add Deal
          </button>
        }
      />

      {/* Summary Bar */}
      <div className="px-8 py-3 bg-white border-b border-slate-200 flex items-center gap-8">
        <div>
          <span className="text-sm text-slate-500">Total Deals</span>
          <span className="ml-2 text-sm font-semibold text-slate-900">
            {getTotalDealCount()}
          </span>
        </div>
        <div>
          <span className="text-sm text-slate-500">Pipeline Value</span>
          <span className="ml-2 text-sm font-semibold text-slate-900">
            £
            {getTotalPipelineValue().toLocaleString("en-GB", {
              minimumFractionDigits: 0,
              maximumFractionDigits: 0,
            })}
          </span>
        </div>
        <div className="flex-1" />
        {/* Scroll Buttons */}
        <div className="flex gap-1">
          <button
            onClick={() => scroll("left")}
            className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500 hover:text-slate-700 transition-colors"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          <button
            onClick={() => scroll("right")}
            className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500 hover:text-slate-700 transition-colors"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Kanban Board */}
      <div
        ref={scrollRef}
        className="flex-1 overflow-x-auto overflow-y-hidden px-8 py-6 bg-slate-50"
      >
        <div className="flex gap-4 h-full min-w-max">
          {sortedStages.map((stage) => {
            const count = getStageCount(stage.id);
            const total = getStageTotal(stage.id);
            const isOver =
              dragOverStage === stage.id &&
              draggedDeal?.stageId !== stage.id;

            return (
              <div
                key={stage.id}
                className={`flex-shrink-0 w-56 flex flex-col rounded-lg transition-all duration-200 ${
                  isOver
                    ? "bg-indigo-50 ring-2 ring-indigo-300"
                    : "bg-slate-100"
                }`}
                onDragOver={(e) => handleDragOver(e, stage.id)}
                onDragLeave={handleDragLeave}
                onDrop={(e) => handleDrop(e, stage.id)}
              >
                {/* Column Header */}
                <div className="p-3 border-b border-slate-200 flex-shrink-0">
                  <div className="flex items-center gap-2 mb-1.5">
                    <div
                      className="w-2.5 h-2.5 rounded-full flex-shrink-0"
                      style={{ backgroundColor: stage.colour }}
                    />
                    <h3
                      className="text-xs font-semibold text-slate-800 leading-tight truncate"
                      title={stage.name}
                    >
                      {stage.name}
                    </h3>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-slate-500">
                      {count} {count === 1 ? "deal" : "deals"}
                    </span>
                    {total > 0 && (
                      <span className="text-xs font-medium text-slate-700">
                        £{total.toLocaleString("en-GB", { maximumFractionDigits: 0 })}
                      </span>
                    )}
                  </div>
                </div>

                {/* Cards Area */}
                <div className="flex-1 overflow-y-auto p-2 space-y-2 min-h-0">
                  {(deals[stage.id] || []).map((deal) => (
                    <div
                      key={deal.id}
                      draggable
                      onDragStart={(e) => handleDragStart(e, deal)}
                      onDragEnd={handleDragEnd}
                      onClick={() => router.push(`/deals/${deal.id}`)}
                      className={`bg-white rounded-lg p-3 cursor-grab active:cursor-grabbing shadow-sm hover:shadow-md transition-all border border-slate-200 hover:border-indigo-300 group ${
                        updating === deal.id ? "opacity-60" : ""
                      }`}
                    >
                      <div className="flex items-start gap-2">
                        <GripVertical className="w-3.5 h-3.5 text-slate-300 group-hover:text-slate-400 flex-shrink-0 mt-0.5" />
                        <div className="flex-1 min-w-0">
                          <h4 className="text-sm font-semibold text-slate-900 leading-tight mb-1 line-clamp-2">
                            {deal.title}
                          </h4>
                          {deal.company && (
                            <div className="flex items-center gap-1 mb-1.5">
                              <Building2 className="w-3 h-3 text-slate-400 flex-shrink-0" />
                              <span className="text-xs text-slate-500 truncate">
                                {deal.company.name}
                              </span>
                            </div>
                          )}
                          <div className="flex items-center justify-between gap-2">
                            {deal.value ? (
                              <span className="text-sm font-bold text-slate-900">
                                £
                                {deal.value.toLocaleString("en-GB", {
                                  maximumFractionDigits: 0,
                                })}
                              </span>
                            ) : (
                              <span className="text-xs text-slate-400">
                                No value
                              </span>
                            )}
                            {deal.probability !== undefined &&
                              deal.probability !== null && (
                                <span
                                  className={`text-xs px-1.5 py-0.5 rounded font-medium ${
                                    deal.probability >= 70
                                      ? "bg-green-100 text-green-700"
                                      : deal.probability >= 40
                                        ? "bg-amber-100 text-amber-700"
                                        : "bg-red-100 text-red-700"
                                  }`}
                                >
                                  {deal.probability}%
                                </span>
                              )}
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}

                  {/* Empty State / Drop Target */}
                  {count === 0 && (
                    <div
                      className={`flex items-center justify-center h-24 rounded-lg border-2 border-dashed transition-colors ${
                        isOver
                          ? "border-indigo-400 bg-indigo-50"
                          : "border-slate-200 bg-transparent"
                      }`}
                    >
                      <p className="text-xs text-slate-400 text-center px-2">
                        {isOver ? "Drop here" : "No deals yet"}
                      </p>
                    </div>
                  )}
                </div>

                {/* Column Footer - Add Deal */}
                <div className="p-2 flex-shrink-0">
                  <button
                    onClick={() => router.push("/deals/new")}
                    className="w-full flex items-center justify-center gap-1.5 py-2 text-xs font-medium text-slate-500 hover:text-indigo-600 hover:bg-white rounded-lg transition-colors"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add Deal
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
