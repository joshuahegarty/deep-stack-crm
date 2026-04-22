"use client";

import { useEffect, useState, useRef, useCallback } from "react";
import { useRouter } from "next/navigation";
import PageHeader from "@/components/page-header";
import { Plus, GripVertical, Building2, ChevronLeft, ChevronRight, X, Pencil, Save, Loader2, Search, User } from "lucide-react";

interface Company {
  id: string;
  name: string;
  status?: string;
  industry?: string;
  leadPriority?: string;
  ecommercePlatforms?: string[];
  size?: string;
  mainPhone?: string;
  mainEmail?: string;
  website?: string;
  currentCouriers?: string[];
  competitorPricing?: string;
  source?: string;
}

interface Deal {
  id: string;
  title: string;
  value?: number;
  weeklyRevenue?: number;
  weeklyMargin?: number;
  probability?: number;
  stageId: string;
  demoCompleted: string;
  stage: { id: string; name: string; isWon: boolean; isLost: boolean; probability: number; order?: number };
  company?: Company | null;
  owner: { name: string };
}

interface Stage {
  id: string;
  name: string;
  order: number;
  probability: number;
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

  // Demo confirmation modal state
  const [showDemoModal, setShowDemoModal] = useState(false);
  const [pendingDrop, setPendingDrop] = useState<{ deal: Deal; oldStageId: string; newStageId: string } | null>(null);

  // Search + owner filter
  const [searchQuery, setSearchQuery] = useState("");
  const [ownerFilter, setOwnerFilter] = useState<string>("all");

  // Company quick-edit panel state
  const [editingCompany, setEditingCompany] = useState<Company | null>(null);
  const [editingDealId, setEditingDealId] = useState<string | null>(null);
  const [companyForm, setCompanyForm] = useState<Record<string, string | number | string[]>>({});
  const [savingCompany, setSavingCompany] = useState(false);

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
              value: deal.value ? parseFloat(String(deal.value)) : undefined,
              weeklyRevenue: deal.weeklyRevenue ? parseFloat(String(deal.weeklyRevenue)) : undefined,
              weeklyMargin: deal.weeklyMargin ? parseFloat(String(deal.weeklyMargin)) : undefined,
              probability: deal.probability as number | undefined,
              stageId: deal.stageId as string,
              demoCompleted: (deal.demoCompleted as string) || "NOT_SET",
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
    const relatedTarget = e.relatedTarget as HTMLElement | null;
    const currentTarget = e.currentTarget as HTMLElement;
    if (!relatedTarget || !currentTarget.contains(relatedTarget)) {
      setDragOverStage(null);
    }
  };

  // Find the "Demo Completed" stage
  const demoCompletedStage = stages.find(
    (s) => s.name.toLowerCase().includes("demo completed")
  );

  const isTargetAtOrPastDemoCompleted = (targetStageId: string): boolean => {
    if (!demoCompletedStage) return false;
    const targetStage = stages.find((s) => s.id === targetStageId);
    if (!targetStage) return false;
    return targetStage.order >= demoCompletedStage.order;
  };

  const executeStageMove = async (
    dealToMove: Deal,
    oldStageId: string,
    newStageId: string,
    demoStatus?: string,
    note?: string
  ) => {
    const newStage = stages.find((s) => s.id === newStageId);

    // Optimistic update
    setDeals((prev) => {
      const updated = { ...prev };
      updated[oldStageId] = updated[oldStageId].filter((d) => d.id !== dealToMove.id);
      const movedDeal = {
        ...dealToMove,
        stageId: newStageId,
        demoCompleted: demoStatus || dealToMove.demoCompleted,
        stage: newStage
          ? { id: newStage.id, name: newStage.name, isWon: newStage.isWon, isLost: newStage.isLost, probability: newStage.probability, order: newStage.order }
          : dealToMove.stage,
      };
      updated[newStageId] = [...(updated[newStageId] || []), movedDeal];
      return updated;
    });
    setUpdating(dealToMove.id);

    try {
      const res = await fetch(`/api/deals/${dealToMove.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          stageId: newStageId,
          ...(demoStatus && { demoCompleted: demoStatus }),
          ...(note && { note }),
        }),
      });

      if (!res.ok) {
        setDeals((prev) => {
          const reverted = { ...prev };
          reverted[newStageId] = reverted[newStageId].filter((d) => d.id !== dealToMove.id);
          reverted[oldStageId] = [...reverted[oldStageId], { ...dealToMove, stageId: oldStageId }];
          return reverted;
        });
      }
    } catch {
      setDeals((prev) => {
        const reverted = { ...prev };
        reverted[newStageId] = reverted[newStageId].filter((d) => d.id !== dealToMove.id);
        reverted[oldStageId] = [...reverted[oldStageId], { ...dealToMove, stageId: oldStageId }];
        return reverted;
      });
    } finally {
      setUpdating(null);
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
    setDraggedDeal(null);

    // Check if we need to ask about demo completion
    const needsDemoAnswer =
      dealToMove.demoCompleted === "NOT_SET" &&
      isTargetAtOrPastDemoCompleted(stageId);

    if (needsDemoAnswer) {
      setPendingDrop({ deal: dealToMove, oldStageId, newStageId: stageId });
      setShowDemoModal(true);
      return;
    }

    await executeStageMove(dealToMove, oldStageId, stageId);
  };

  const handleDemoResponse = async (response: "YES" | "NO") => {
    if (!pendingDrop) return;
    setShowDemoModal(false);

    const note = response === "YES"
      ? "Demo was completed before this stage move"
      : "No demo — customer progressed without a demo";

    await executeStageMove(pendingDrop.deal, pendingDrop.oldStageId, pendingDrop.newStageId, response, note);
    setPendingDrop(null);
  };

  const handleDemoCancelDrop = () => {
    setShowDemoModal(false);
    setPendingDrop(null);
  };

  // ─── Company Quick-Edit ───────────────────────────────────────────────────
  const openCompanyEditor = (e: React.MouseEvent, deal: Deal) => {
    e.stopPropagation(); // Don't navigate to deal
    if (!deal.company) return;
    const c = deal.company;
    setEditingCompany(c);
    setEditingDealId(deal.id);
    setCompanyForm({
      name: c.name || "",
      leadPriority: c.leadPriority || "",
      ecommercePlatforms: c.ecommercePlatforms || [],
      currentCouriers: c.currentCouriers || [],
      mainPhone: c.mainPhone || "",
      mainEmail: c.mainEmail || "",
      website: c.website || "",
      competitorPricing: c.competitorPricing || "",
      source: c.source || "",
    });
  };

  const saveCompany = async () => {
    if (!editingCompany) return;
    setSavingCompany(true);
    try {
      const res = await fetch(`/api/companies/${editingCompany.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(companyForm),
      });

      if (res.ok) {
        // Update deal cards with new company data
        const updatedCompany: Company = {
          ...editingCompany,
          name: companyForm.name as string,
          leadPriority: companyForm.leadPriority as string,
          ecommercePlatforms: companyForm.ecommercePlatforms as string[],
          currentCouriers: companyForm.currentCouriers as string[],
          mainPhone: companyForm.mainPhone as string,
          mainEmail: companyForm.mainEmail as string,
          website: companyForm.website as string,
          competitorPricing: companyForm.competitorPricing as string,
          source: companyForm.source as string,
        };

        setDeals((prev) => {
          const updated = { ...prev };
          Object.keys(updated).forEach((stageId) => {
            updated[stageId] = updated[stageId].map((d) =>
              d.company?.id === editingCompany.id ? { ...d, company: updatedCompany } : d
            );
          });
          return updated;
        });

        setEditingCompany(null);
        setEditingDealId(null);
      }
    } catch (err) {
      console.error("Failed to save company:", err);
    } finally {
      setSavingCompany(false);
    }
  };

  // ─── Scroll Controls ───────────────────────────────────────────────────────

  const scroll = useCallback((direction: "left" | "right") => {
    if (scrollRef.current) {
      scrollRef.current.scrollBy({
        left: direction === "left" ? -300 : 300,
        behavior: "smooth",
      });
    }
  }, []);

  // Auto-scroll the kanban to the first stage column that contains deals
  // matching the current filter. Fires whenever the filter changes so the
  // user immediately sees their results instead of having to hunt for them.
  useEffect(() => {
    const filterActive = searchQuery.trim() !== "" || ownerFilter !== "all";
    const container = scrollRef.current;
    if (!container) return;

    if (!filterActive) {
      // Filters cleared → return to the start of the pipeline.
      container.scrollTo({ left: 0, behavior: "smooth" });
      return;
    }

    // Find the first stage column in DOM order that has matches.
    const columns = container.querySelectorAll<HTMLElement>("[data-stage-id]");
    for (const col of Array.from(columns)) {
      const stageId = col.getAttribute("data-stage-id");
      if (!stageId) continue;
      if ((filteredDeals[stageId] || []).length > 0) {
        // Centre the matching column horizontally within the visible area.
        const target =
          col.offsetLeft - (container.clientWidth / 2) + (col.offsetWidth / 2);
        const maxLeft = container.scrollWidth - container.clientWidth;
        container.scrollTo({
          left: Math.max(0, Math.min(maxLeft, target)),
          behavior: "smooth",
        });
        break;
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchQuery, ownerFilter, loading]);

  // ─── Helpers ────────────────────────────────────────────────────────────────

  // Unique list of deal owners for the assignee dropdown, built from whatever
  // deals are currently loaded so we never show owners who have no deals.
  const uniqueOwners = Array.from(
    new Set(
      Object.values(deals)
        .flat()
        .map((d) => d.owner?.name)
        .filter((n): n is string => !!n)
    )
  ).sort();

  // Apply search + owner filter to produce the map the kanban actually renders.
  const q = searchQuery.trim().toLowerCase();
  const matchesFilter = (d: Deal): boolean => {
    if (ownerFilter !== "all" && d.owner?.name !== ownerFilter) return false;
    if (!q) return true;
    return (
      d.title.toLowerCase().includes(q) ||
      (d.company?.name || "").toLowerCase().includes(q) ||
      (d.owner?.name || "").toLowerCase().includes(q)
    );
  };
  const filteredDeals: Record<string, Deal[]> = Object.fromEntries(
    Object.entries(deals).map(([stageId, stageDeals]) => [
      stageId,
      stageDeals.filter(matchesFilter),
    ])
  );

  const getStageTotal = (stageId: string): number => {
    return (filteredDeals[stageId] || []).reduce((sum, d) => sum + (d.value || 0), 0);
  };

  const getStageWeighted = (stageId: string): number => {
    const stage = stages.find((s) => s.id === stageId);
    const prob = stage?.probability ?? 50;
    return (filteredDeals[stageId] || []).reduce((sum, d) => sum + ((d.value || 0) * prob) / 100, 0);
  };

  const getStageCount = (stageId: string): number => {
    return (filteredDeals[stageId] || []).length;
  };

  const getTotalPipelineValue = (): number => {
    return Object.values(filteredDeals).flat().reduce((sum, d) => sum + (d.value || 0), 0);
  };

  const getTotalWeightedValue = (): number => {
    return Object.keys(filteredDeals).reduce((sum, stageId) => sum + getStageWeighted(stageId), 0);
  };

  const getTotalDealCount = (): number => {
    return Object.values(filteredDeals).flat().length;
  };

  const priorityColour = (priority?: string) => {
    if (priority === "HIGH") return "bg-red-100 text-red-700 border-red-200";
    if (priority === "MEDIUM") return "bg-amber-100 text-amber-700 border-amber-200";
    if (priority === "LOW") return "bg-green-100 text-green-700 border-green-200";
    return "";
  };

  if (loading) {
    return (
      <div className="p-8">
        <div className="h-12 bg-slate-200 rounded animate-pulse mb-6" />
        <div className="flex gap-4">
          {[...Array(6)].map((_, i) => (
            <div key={i} className="flex-shrink-0 w-64 h-96 bg-slate-100 rounded-lg animate-pulse" />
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
      <div className="px-8 py-3 bg-white border-b border-slate-200 flex items-center gap-6 flex-wrap">
        <div>
          <span className="text-sm text-slate-500">Total Deals</span>
          <span className="ml-2 text-sm font-semibold text-slate-900">
            {getTotalDealCount()}
          </span>
        </div>
        <div>
          <span className="text-sm text-slate-500">Pipeline Value</span>
          <span className="ml-2 text-sm font-semibold text-slate-900">
            £{getTotalPipelineValue().toLocaleString("en-GB", { maximumFractionDigits: 0 })}
          </span>
        </div>
        <div>
          <span className="text-sm text-slate-500">Weighted Value</span>
          <span className="ml-2 text-sm font-semibold text-green-700">
            £{getTotalWeightedValue().toLocaleString("en-GB", { maximumFractionDigits: 0 })}
          </span>
        </div>

        {/* Search */}
        <div className="relative ml-auto">
          <Search className="w-4 h-4 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search deals, companies, owners…"
            className="pl-8 pr-8 py-1.5 w-64 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery("")}
              className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
              title="Clear search"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Owner filter */}
        <div className="relative">
          <User className="w-4 h-4 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <select
            value={ownerFilter}
            onChange={(e) => setOwnerFilter(e.target.value)}
            className={`pl-8 pr-8 py-1.5 text-sm border rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 appearance-none bg-white ${
              ownerFilter !== "all"
                ? "border-indigo-400 text-indigo-700 font-medium"
                : "border-slate-300 text-slate-700"
            }`}
          >
            <option value="all">All assignees</option>
            {uniqueOwners.map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </select>
        </div>

        {(searchQuery || ownerFilter !== "all") && (
          <button
            onClick={() => {
              setSearchQuery("");
              setOwnerFilter("all");
            }}
            className="text-xs text-slate-500 hover:text-slate-700 underline"
          >
            Clear filters
          </button>
        )}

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
            const weighted = getStageWeighted(stage.id);
            const isOver = dragOverStage === stage.id && draggedDeal?.stageId !== stage.id;

            return (
              <div
                key={stage.id}
                data-stage-id={stage.id}
                className={`flex-shrink-0 w-64 flex flex-col rounded-lg transition-all duration-200 ${
                  isOver ? "bg-indigo-50 ring-2 ring-indigo-300" : "bg-slate-100"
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
                    <span className="ml-auto text-xs font-medium text-slate-400">
                      {stage.probability}%
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-slate-500">
                      {count} {count === 1 ? "deal" : "deals"}
                    </span>
                    <div className="text-right">
                      {total > 0 && (
                        <span className="text-xs font-medium text-slate-700 block">
                          £{total.toLocaleString("en-GB", { maximumFractionDigits: 0 })}
                        </span>
                      )}
                      {weighted > 0 && (
                        <span className="text-xs text-green-600 block">
                          £{weighted.toLocaleString("en-GB", { maximumFractionDigits: 0 })} wtd
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Cards Area */}
                <div className="flex-1 overflow-y-auto p-2 space-y-2 min-h-0">
                  {(filteredDeals[stage.id] || []).map((deal) => (
                    <div
                      key={deal.id}
                      draggable
                      onDragStart={(e) => handleDragStart(e, deal)}
                      onDragEnd={handleDragEnd}
                      onClick={() => router.push(`/deals/${deal.id}`)}
                      className={`rounded-lg p-3 cursor-grab active:cursor-grabbing shadow-sm hover:shadow-md transition-all border hover:border-indigo-300 group ${
                        updating === deal.id ? "opacity-60" : ""
                      } ${
                        deal.demoCompleted === "YES"
                          ? "bg-green-50 border-green-200"
                          : deal.demoCompleted === "NO" || deal.demoCompleted === "SKIPPED"
                            ? "bg-amber-50 border-amber-200"
                            : "bg-white border-slate-200"
                      }`}
                    >
                      <div className="flex items-start gap-2">
                        <GripVertical className="w-3.5 h-3.5 text-slate-300 group-hover:text-slate-400 flex-shrink-0 mt-0.5" />
                        <div className="flex-1 min-w-0">
                          <h4 className="text-sm font-semibold text-slate-900 leading-tight mb-1 line-clamp-2">
                            {deal.title}
                          </h4>

                          {/* Company Info Block */}
                          {deal.company && (
                            <div className="mb-2">
                              <div className="flex items-center gap-1 mb-1">
                                <Building2 className="w-3 h-3 text-slate-400 flex-shrink-0" />
                                <span className="text-xs font-medium text-slate-700 truncate">
                                  {deal.company.name}
                                </span>
                                <button
                                  onClick={(e) => openCompanyEditor(e, deal)}
                                  className="p-0.5 rounded hover:bg-slate-100 text-slate-300 hover:text-indigo-500 transition-colors opacity-0 group-hover:opacity-100 flex-shrink-0"
                                  title="Edit company"
                                >
                                  <Pencil className="w-2.5 h-2.5" />
                                </button>
                                {deal.company.leadPriority && (
                                  <span className={`text-[10px] px-1 py-0.5 rounded font-medium ml-auto flex-shrink-0 ${priorityColour(deal.company.leadPriority)}`}>
                                    {deal.company.leadPriority}
                                  </span>
                                )}
                              </div>

                              {/* Key company stats */}
                              <div className="flex flex-wrap gap-1">
                                {deal.company.ecommercePlatforms && deal.company.ecommercePlatforms.length > 0 && (
                                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-purple-50 text-purple-600 border border-purple-100">
                                    {deal.company.ecommercePlatforms.slice(0, 2).join(", ")}
                                    {deal.company.ecommercePlatforms.length > 2 && ` +${deal.company.ecommercePlatforms.length - 2}`}
                                  </span>
                                )}
                              </div>
                            </div>
                          )}

                          {/* No company assigned */}
                          {!deal.company && (
                            <div className="flex items-center gap-1 mb-2">
                              <Building2 className="w-3 h-3 text-slate-300 flex-shrink-0" />
                              <span className="text-xs text-slate-400 italic">No company</span>
                            </div>
                          )}

                          {/* Weekly Revenue & Margin */}
                          {(deal.weeklyRevenue !== undefined || deal.weeklyMargin !== undefined) && (
                            <div className="flex items-center gap-2 mb-1 text-[11px]">
                              <span className="text-slate-600">
                                {deal.weeklyRevenue !== undefined
                                  ? `£${deal.weeklyRevenue.toLocaleString("en-GB", { maximumFractionDigits: 0 })}/wk`
                                  : "—/wk"}
                              </span>
                              <span className="text-slate-300">·</span>
                              <span className="text-green-600 font-medium">
                                {deal.weeklyMargin !== undefined
                                  ? `£${deal.weeklyMargin.toLocaleString("en-GB", { maximumFractionDigits: 0 })} margin`
                                  : "— margin"}
                              </span>
                            </div>
                          )}

                          {/* Value & Weighted */}
                          <div className="flex items-center justify-between gap-2">
                            {deal.value ? (
                              <div>
                                <span className="text-sm font-bold text-slate-900">
                                  £{deal.value.toLocaleString("en-GB", { maximumFractionDigits: 0 })}
                                </span>
                                <span className="text-[10px] text-green-600 ml-1">
                                  (£{((deal.value * stage.probability) / 100).toLocaleString("en-GB", { maximumFractionDigits: 0 })} wtd)
                                </span>
                              </div>
                            ) : (
                              <span className="text-xs text-slate-400">No value</span>
                            )}
                            <span
                              className={`text-xs px-1.5 py-0.5 rounded font-medium ${
                                stage.probability >= 70
                                  ? "bg-green-100 text-green-700"
                                  : stage.probability >= 40
                                    ? "bg-amber-100 text-amber-700"
                                    : "bg-red-100 text-red-700"
                              }`}
                            >
                              {stage.probability}%
                            </span>
                          </div>

                          {/* Demo status indicator */}
                          {deal.demoCompleted !== "NOT_SET" && (
                            <div className={`flex items-center gap-1 mt-1.5 text-[10px] font-medium ${
                              deal.demoCompleted === "YES"
                                ? "text-green-700"
                                : "text-amber-700"
                            }`}>
                              <span className={`w-1.5 h-1.5 rounded-full ${
                                deal.demoCompleted === "YES" ? "bg-green-500" : "bg-amber-500"
                              }`} />
                              {deal.demoCompleted === "YES" ? "Demo done" : deal.demoCompleted === "SKIPPED" ? "Demo skipped" : "No demo"}
                            </div>
                          )}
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

      {/* ─── Demo Completion Modal ───────────────────────────────────────── */}
      {showDemoModal && pendingDrop && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
          <div className="bg-white rounded-xl shadow-xl p-6 w-full max-w-sm mx-4">
            <h3 className="text-lg font-bold text-slate-900 mb-2">Demo Completed?</h3>
            <p className="text-sm text-slate-600 mb-1">
              You&apos;re moving <span className="font-semibold">{pendingDrop.deal.title}</span> past the demo stage.
            </p>
            <p className="text-sm text-slate-600 mb-6">Was a demo completed for this deal?</p>
            <div className="flex gap-3">
              <button
                onClick={() => handleDemoResponse("YES")}
                className="flex-1 px-4 py-2.5 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors font-medium text-sm"
              >
                Yes
              </button>
              <button
                onClick={() => handleDemoResponse("NO")}
                className="flex-1 px-4 py-2.5 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors font-medium text-sm"
              >
                No
              </button>
              <button
                onClick={handleDemoCancelDrop}
                className="px-4 py-2.5 bg-slate-100 text-slate-700 rounded-lg hover:bg-slate-200 transition-colors font-medium text-sm"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ─── Company Quick-Edit Panel ────────────────────────────────────── */}
      {editingCompany && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div className="absolute inset-0 bg-black/30" onClick={() => { setEditingCompany(null); setEditingDealId(null); }} />
          <div className="relative w-full max-w-md bg-white shadow-2xl h-full overflow-y-auto">
            {/* Header */}
            <div className="sticky top-0 bg-white border-b border-slate-200 px-6 py-4 flex items-center justify-between z-10">
              <div>
                <h3 className="text-lg font-bold text-slate-900">Edit Company</h3>
                <p className="text-sm text-slate-500">{editingCompany.name}</p>
              </div>
              <button
                onClick={() => { setEditingCompany(null); setEditingDealId(null); }}
                className="p-2 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-slate-600 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-5">
              {/* Company Name */}
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Company Name</label>
                <input
                  type="text"
                  value={companyForm.name as string}
                  onChange={(e) => setCompanyForm({ ...companyForm, name: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              {/* Lead Priority */}
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Lead Priority</label>
                <select
                  value={companyForm.leadPriority as string}
                  onChange={(e) => setCompanyForm({ ...companyForm, leadPriority: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                >
                  <option value="">Not Set</option>
                  <option value="HIGH">High</option>
                  <option value="MEDIUM">Medium</option>
                  <option value="LOW">Low</option>
                </select>
              </div>

              {/* Source */}
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Source</label>
                <select
                  value={companyForm.source as string}
                  onChange={(e) => setCompanyForm({ ...companyForm, source: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                >
                  <option value="">Not Set</option>
                  <option value="GHL">GHL</option>
                  <option value="Website">Website</option>
                  <option value="Referral">Referral</option>
                  <option value="LinkedIn">LinkedIn</option>
                  <option value="Cold Outreach">Cold Outreach</option>
                </select>
              </div>

              <hr className="border-slate-200" />

              {/* Ecommerce Platforms */}
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Ecommerce Platforms</label>
                <div className="flex flex-wrap gap-2 mb-2">
                  {["Shopify", "Amazon", "eBay", "WooCommerce", "Magento", "BigCommerce", "Etsy", "Other"].map((platform) => {
                    const selected = ((companyForm.ecommercePlatforms as string[]) || []).includes(platform);
                    return (
                      <button
                        key={platform}
                        type="button"
                        onClick={() => {
                          const current = (companyForm.ecommercePlatforms as string[]) || [];
                          setCompanyForm({
                            ...companyForm,
                            ecommercePlatforms: selected
                              ? current.filter((p) => p !== platform)
                              : [...current, platform],
                          });
                        }}
                        className={`text-xs px-2.5 py-1.5 rounded-lg border transition-colors ${
                          selected
                            ? "bg-purple-50 text-purple-700 border-purple-300"
                            : "bg-white text-slate-500 border-slate-200 hover:border-slate-300"
                        }`}
                      >
                        {platform}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Current Couriers */}
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Current Couriers</label>
                <div className="flex flex-wrap gap-2 mb-2">
                  {["DPD", "Royal Mail", "Hermes/Evri", "DHL", "UPS", "FedEx", "Yodel", "Amazon Logistics", "Other"].map((courier) => {
                    const selected = ((companyForm.currentCouriers as string[]) || []).includes(courier);
                    return (
                      <button
                        key={courier}
                        type="button"
                        onClick={() => {
                          const current = (companyForm.currentCouriers as string[]) || [];
                          setCompanyForm({
                            ...companyForm,
                            currentCouriers: selected
                              ? current.filter((c) => c !== courier)
                              : [...current, courier],
                          });
                        }}
                        className={`text-xs px-2.5 py-1.5 rounded-lg border transition-colors ${
                          selected
                            ? "bg-blue-50 text-blue-700 border-blue-300"
                            : "bg-white text-slate-500 border-slate-200 hover:border-slate-300"
                        }`}
                      >
                        {courier}
                      </button>
                    );
                  })}
                </div>
              </div>

              <hr className="border-slate-200" />

              {/* Contact Info */}
              <h4 className="text-sm font-semibold text-slate-800">Contact Details</h4>

              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Phone</label>
                <input
                  type="tel"
                  value={companyForm.mainPhone as string}
                  onChange={(e) => setCompanyForm({ ...companyForm, mainPhone: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Email</label>
                <input
                  type="email"
                  value={companyForm.mainEmail as string}
                  onChange={(e) => setCompanyForm({ ...companyForm, mainEmail: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Website</label>
                <input
                  type="url"
                  value={companyForm.website as string}
                  onChange={(e) => setCompanyForm({ ...companyForm, website: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <hr className="border-slate-200" />

              {/* Competitor Pricing */}
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Competitor Pricing Notes</label>
                <textarea
                  value={companyForm.competitorPricing as string}
                  onChange={(e) => setCompanyForm({ ...companyForm, competitorPricing: e.target.value })}
                  rows={3}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 resize-none"
                />
              </div>
            </div>

            {/* Footer */}
            <div className="sticky bottom-0 bg-white border-t border-slate-200 px-6 py-4 flex gap-3">
              <button
                onClick={saveCompany}
                disabled={savingCompany}
                className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors font-medium text-sm disabled:opacity-50"
              >
                {savingCompany ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                {savingCompany ? "Saving..." : "Save Changes"}
              </button>
              <button
                onClick={() => { setEditingCompany(null); setEditingDealId(null); }}
                className="px-4 py-2.5 bg-slate-100 text-slate-700 rounded-lg hover:bg-slate-200 transition-colors font-medium text-sm"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
