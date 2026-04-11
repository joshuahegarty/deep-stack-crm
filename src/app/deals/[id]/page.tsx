"use client";

import { useEffect, useState, useCallback } from "react";
import { useRouter, useParams } from "next/navigation";
import PageHeader from "@/components/page-header";
import Badge from "@/components/badge";
import SalesRoomModal from "@/components/sales-room-modal";
import {
  ChevronLeft, Building2, DollarSign, Target, Package,
  Globe, Phone, Mail, ExternalLink, Clock, ArrowRight,
  CheckCircle2, XCircle, HelpCircle, UserCircle2, Pencil, Check, X,
  DoorOpen
} from "lucide-react";
import { format, formatDistanceToNow } from "date-fns";

// ─── Types ───────────────────────────────────────────────────────────────────

interface CompanyContact {
  id: string;
  firstName: string;
  lastName: string;
  email?: string;
  mobile?: string;
  directPhone?: string;
  jobTitle?: string;
  isPrimaryContact?: boolean;
}

interface Company {
  id: string;
  name: string;
  tradingName?: string;
  status?: string;
  industry?: string;
  size?: string;
  website?: string;
  mainPhone?: string;
  mainEmail?: string;
  leadPriority?: string;
  source?: string;
  ecommercePlatforms?: string[];
  currentCouriers?: string[];
  competitorPricing?: string;
  contacts?: CompanyContact[];
}

interface DealActivity {
  id: string;
  type: string;
  subject: string;
  description?: string | null;
  dueDate?: string | null;
  completedAt?: string | null;
  createdAt: string;
  owner?: { id: string; name: string } | null;
}

interface Deal {
  id: string;
  title: string;
  value?: number;
  weeklyRevenue?: number;
  weeklyMargin?: number;
  parcelsPerWeek?: number;
  marginPerShipment?: number;
  googleFolderUrl?: string | null;
  offerNotes?: string | null;
  currency: string;
  probability?: number;
  expectedCloseDate?: string;
  closedAt?: string;
  description?: string;
  demoCompleted: string;
  lostReason?: string | null;
  lostNotes?: string | null;
  stageId: string;
  stage: { id: string; name: string; isWon: boolean; isLost: boolean; probability: number; order: number };
  company?: Company | null;
  owner: { id: string; name: string } | null;
  createdAt: string;
  activities?: DealActivity[];
}

interface PipelineStage {
  id: string;
  name: string;
  probability: number;
  order: number;
  colour: string;
}

interface StageHistoryEntry {
  id: string;
  fromStage: { id: string; name: string; colour: string; order: number } | null;
  toStage: { id: string; name: string; colour: string; order: number };
  movedBy: { id: string; name: string } | null;
  note: string | null;
  createdAt: string;
}

// ─── Component ───────────────────────────────────────────────────────────────

export default function DealDetailPage() {
  const router = useRouter();
  const params = useParams();
  const dealId = params.id as string;

  const [deal, setDeal] = useState<Deal | null>(null);
  const [stages, setStages] = useState<PipelineStage[]>([]);
  const [history, setHistory] = useState<StageHistoryEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [updatingStage, setUpdatingStage] = useState(false);
  const [salesUsers, setSalesUsers] = useState<Array<{ id: string; name: string }>>([]);
  const [updatingOwner, setUpdatingOwner] = useState(false);
  const [editingTitle, setEditingTitle] = useState(false);
  const [titleInput, setTitleInput] = useState("");
  const [savingTitle, setSavingTitle] = useState(false);
  const [showRoomModal, setShowRoomModal] = useState(false);

  // Demo confirmation modal state
  const [showDemoModal, setShowDemoModal] = useState(false);
  const [pendingStageId, setPendingStageId] = useState<string | null>(null);

  // Closed Lost modal state
  const [showLostModal, setShowLostModal] = useState(false);
  const [pendingLostStageId, setPendingLostStageId] = useState<string | null>(null);
  const [lostReasonInput, setLostReasonInput] = useState<string>("");
  const [lostNotesInput, setLostNotesInput] = useState<string>("");

  const LOST_REASONS = [
    "Price too high",
    "Went with competitor",
    "Timing — not right now",
    "No budget",
    "Lost contact / ghosted",
    "Not a fit",
    "Internal decision changed",
    "Other",
  ];

  const fetchHistory = useCallback(async () => {
    try {
      const res = await fetch(`/api/deals/${dealId}/history`);
      if (res.ok) {
        setHistory(await res.json());
      }
    } catch {
      // History is non-critical — don't block the page
    }
  }, [dealId]);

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
          weeklyRevenue: dealData.weeklyRevenue ? parseFloat(String(dealData.weeklyRevenue)) : undefined,
          weeklyMargin: dealData.weeklyMargin ? parseFloat(String(dealData.weeklyMargin)) : undefined,
          parcelsPerWeek: dealData.parcelsPerWeek ?? undefined,
          marginPerShipment: dealData.marginPerShipment ? parseFloat(String(dealData.marginPerShipment)) : undefined,
        });
        setStages(stagesData);
      } catch (err) {
        setError(err instanceof Error ? err.message : "An error occurred");
      } finally {
        setLoading(false);
      }
    };

    fetchData();
    fetchHistory();

    // Load the list of salespeople for the owner-assignment dropdown.
    fetch("/api/users?role=SALES")
      .then((r) => (r.ok ? r.json() : []))
      .then((u) => setSalesUsers(Array.isArray(u) ? u : []))
      .catch(() => setSalesUsers([]));
  }, [dealId, fetchHistory]);

  const handleOwnerChange = async (newOwnerId: string) => {
    if (!deal) return;
    setUpdatingOwner(true);
    try {
      const res = await fetch(`/api/deals/${dealId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ownerId: newOwnerId || null }),
      });
      if (!res.ok) throw new Error("Failed to update owner");
      const updatedDeal = await res.json();
      setDeal({
        ...updatedDeal,
        value: updatedDeal.value != null ? parseFloat(String(updatedDeal.value)) : undefined,
        weeklyRevenue: updatedDeal.weeklyRevenue != null ? parseFloat(String(updatedDeal.weeklyRevenue)) : undefined,
        weeklyMargin: updatedDeal.weeklyMargin != null ? parseFloat(String(updatedDeal.weeklyMargin)) : undefined,
        parcelsPerWeek: updatedDeal.parcelsPerWeek ?? undefined,
        marginPerShipment: updatedDeal.marginPerShipment != null ? parseFloat(String(updatedDeal.marginPerShipment)) : undefined,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update owner");
    } finally {
      setUpdatingOwner(false);
    }
  };

  const startEditTitle = () => {
    if (!deal) return;
    setTitleInput(deal.title);
    setEditingTitle(true);
  };

  const cancelEditTitle = () => {
    setEditingTitle(false);
    setTitleInput("");
  };

  const saveTitle = async () => {
    if (!deal) return;
    const trimmed = titleInput.trim();
    if (!trimmed || trimmed === deal.title) {
      cancelEditTitle();
      return;
    }
    setSavingTitle(true);
    try {
      const res = await fetch(`/api/deals/${dealId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: trimmed }),
      });
      if (!res.ok) throw new Error("Failed to update deal name");
      const updatedDeal = await res.json();
      setDeal({
        ...updatedDeal,
        value: updatedDeal.value != null ? parseFloat(String(updatedDeal.value)) : undefined,
        weeklyRevenue: updatedDeal.weeklyRevenue != null ? parseFloat(String(updatedDeal.weeklyRevenue)) : undefined,
        weeklyMargin: updatedDeal.weeklyMargin != null ? parseFloat(String(updatedDeal.weeklyMargin)) : undefined,
        parcelsPerWeek: updatedDeal.parcelsPerWeek ?? undefined,
        marginPerShipment: updatedDeal.marginPerShipment != null ? parseFloat(String(updatedDeal.marginPerShipment)) : undefined,
      });
      setEditingTitle(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update deal name");
    } finally {
      setSavingTitle(false);
    }
  };

  // Find the "Demo Completed" stage
  const demoCompletedStage = stages.find(
    (s) => s.name.toLowerCase().includes("demo completed")
  );

  // Is the target stage at or past "Demo Completed"?
  const isTargetAtOrPastDemoCompleted = (targetStageId: string): boolean => {
    if (!demoCompletedStage) return false;
    const targetStage = stages.find((s) => s.id === targetStageId);
    if (!targetStage) return false;
    return targetStage.order >= demoCompletedStage.order;
  };

  const executeStageChange = async (
    newStageId: string,
    demoStatus?: string,
    note?: string,
    lostReason?: string,
    lostNotes?: string
  ) => {
    if (!deal) return;
    setUpdatingStage(true);
    try {
      const res = await fetch(`/api/deals/${dealId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          stageId: newStageId,
          ...(demoStatus && { demoCompleted: demoStatus }),
          ...(note && { note }),
          ...(lostReason && { lostReason }),
          ...(lostNotes !== undefined && { lostNotes }),
        }),
      });

      if (!res.ok) throw new Error("Failed to update stage");

      const updatedDeal = await res.json();
      setDeal({
        ...updatedDeal,
        value: updatedDeal.value != null ? parseFloat(String(updatedDeal.value)) : undefined,
        weeklyRevenue: updatedDeal.weeklyRevenue != null ? parseFloat(String(updatedDeal.weeklyRevenue)) : undefined,
        weeklyMargin: updatedDeal.weeklyMargin != null ? parseFloat(String(updatedDeal.weeklyMargin)) : undefined,
        parcelsPerWeek: updatedDeal.parcelsPerWeek ?? undefined,
        marginPerShipment: updatedDeal.marginPerShipment != null ? parseFloat(String(updatedDeal.marginPerShipment)) : undefined,
      });
      // Refresh history after stage change
      fetchHistory();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update stage");
    } finally {
      setUpdatingStage(false);
    }
  };

  const handleStageChange = async (newStageId: string) => {
    if (!deal) return;

    // Moving into a Closed Lost stage — always capture a reason + notes first.
    const targetStage = stages.find((s) => s.id === newStageId);
    const targetName = targetStage?.name.toLowerCase() || "";
    const movingToLost =
      targetName.includes("closed lost") || targetName === "lost";
    if (movingToLost && deal.stageId !== newStageId) {
      setPendingLostStageId(newStageId);
      setLostReasonInput("");
      setLostNotesInput("");
      setShowLostModal(true);
      return;
    }

    // If demo status hasn't been set and the target stage is at or past
    // "Demo Completed", always ask whether a demo happened — regardless
    // of where the deal is coming from.
    const needsDemoAnswer =
      deal.demoCompleted === "NOT_SET" &&
      isTargetAtOrPastDemoCompleted(newStageId);

    if (needsDemoAnswer) {
      setPendingStageId(newStageId);
      setShowDemoModal(true);
      return;
    }

    await executeStageChange(newStageId);
  };

  const handleLostSubmit = async () => {
    if (!pendingLostStageId || !lostReasonInput) return;
    const stageId = pendingLostStageId;
    const reason = lostReasonInput;
    const notes = lostNotesInput;
    setShowLostModal(false);
    setPendingLostStageId(null);
    await executeStageChange(
      stageId,
      undefined,
      `Closed Lost — ${reason}${notes ? `: ${notes}` : ""}`,
      reason,
      notes
    );
  };

  const handleDemoResponse = async (response: "YES" | "NO") => {
    if (!pendingStageId) return;
    setShowDemoModal(false);

    const note = response === "YES"
      ? "Demo was completed before this stage move"
      : "No demo — customer progressed without a demo";

    await executeStageChange(pendingStageId, response, note);
    setPendingStageId(null);
  };

  // ─── Time in current stage calculation ──────────────────────────────────────

  const getTimeInCurrentStage = (): string => {
    if (!deal || history.length === 0) {
      // Fall back to deal creation date
      if (deal) {
        return formatDistanceToNow(new Date(deal.createdAt), { addSuffix: false });
      }
      return "—";
    }
    // Find the most recent history entry that moved TO the current stage
    const lastMoveToCurrentStage = [...history]
      .reverse()
      .find((h) => h.toStage.id === deal.stageId);

    if (lastMoveToCurrentStage) {
      return formatDistanceToNow(new Date(lastMoveToCurrentStage.createdAt), { addSuffix: false });
    }
    return formatDistanceToNow(new Date(deal.createdAt), { addSuffix: false });
  };

  // ─── Render ─────────────────────────────────────────────────────────────────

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

  const priorityColour = (priority?: string) => {
    if (priority === "HIGH") return "bg-red-100 text-red-700";
    if (priority === "MEDIUM") return "bg-amber-100 text-amber-700";
    if (priority === "LOW") return "bg-green-100 text-green-700";
    return "bg-slate-100 text-slate-600";
  };

  const demoStatusBadge = () => {
    switch (deal.demoCompleted) {
      case "YES":
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-green-100 text-green-700 border border-green-200">
            <CheckCircle2 className="w-3.5 h-3.5" /> Demo Completed
          </span>
        );
      case "NO":
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-red-100 text-red-700 border border-red-200">
            <XCircle className="w-3.5 h-3.5" /> No Demo
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-slate-100 text-slate-500 border border-slate-200">
            <HelpCircle className="w-3.5 h-3.5" /> Not Set
          </span>
        );
    }
  };

  const weightedValue = deal.value && deal.stage?.probability
    ? (deal.value * deal.stage.probability) / 100
    : undefined;

  return (
    <div>
      <PageHeader
        title={
          editingTitle ? (
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={titleInput}
                onChange={(e) => setTitleInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") saveTitle();
                  if (e.key === "Escape") cancelEditTitle();
                }}
                autoFocus
                disabled={savingTitle}
                className="text-3xl font-bold text-slate-900 bg-white border-2 border-indigo-400 rounded-lg px-3 py-1 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 min-w-[320px]"
              />
              <button
                onClick={saveTitle}
                disabled={savingTitle}
                className="p-2 rounded-lg bg-green-600 text-white hover:bg-green-700 disabled:opacity-60"
                title="Save"
              >
                <Check className="w-5 h-5" />
              </button>
              <button
                onClick={cancelEditTitle}
                disabled={savingTitle}
                className="p-2 rounded-lg bg-slate-200 text-slate-700 hover:bg-slate-300 disabled:opacity-60"
                title="Cancel"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          ) : (
            <button
              onClick={startEditTitle}
              className="group flex items-center gap-2 text-left"
              title="Click to edit deal name"
            >
              <h1 className="text-3xl font-bold text-slate-900 group-hover:text-indigo-700 transition-colors">
                {deal.title}
              </h1>
              <Pencil className="w-4 h-4 text-slate-400 opacity-0 group-hover:opacity-100 transition-opacity" />
            </button>
          )
        }
        action={
          <div className="flex items-center gap-3">
            <button
              onClick={() => setShowRoomModal(true)}
              className="flex items-center gap-2 px-3 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium shadow-sm"
              title="Open sales rooms for this deal"
            >
              <DoorOpen className="w-4 h-4" />
              Sales room
            </button>
            <div
              className={`flex items-center gap-2 px-3 py-2 rounded-lg border-2 ${
                deal.owner
                  ? "bg-indigo-50 border-indigo-300 text-indigo-900"
                  : "bg-red-50 border-red-300 text-red-800"
              }`}
            >
              <UserCircle2 className="w-5 h-5 flex-shrink-0" />
              <div className="flex flex-col leading-tight">
                <span className="text-[10px] font-semibold uppercase tracking-wide opacity-70">
                  Owned by
                </span>
                <span className="text-sm font-bold">
                  {deal.owner?.name || "Unassigned"}
                </span>
              </div>
            </div>
            <select
              value={deal.owner?.id || ""}
              onChange={(e) => handleOwnerChange(e.target.value)}
              disabled={updatingOwner}
              className="px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm font-medium text-slate-700 hover:border-indigo-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 disabled:opacity-60"
            >
              <option value="">Unassigned</option>
              {/* Include the current owner even if they're not in the sales list,
                  so reassigning away from a legacy owner is still possible. */}
              {deal.owner && !salesUsers.some((u) => u.id === deal.owner!.id) && (
                <option value={deal.owner.id}>{deal.owner.name}</option>
              )}
              {salesUsers.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name}
                </option>
              ))}
            </select>
          </div>
        }
      />

      {/* Demo Confirmation Modal */}
      {showDemoModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
          <div className="bg-white rounded-xl shadow-2xl p-6 max-w-sm w-full mx-4">
            <h3 className="text-base font-semibold text-slate-900 mb-1">
              Demo Completed?
            </h3>
            <p className="text-sm text-slate-500 mb-5">
              Was a demo completed for this deal?
            </p>
            <div className="flex gap-3">
              <button
                onClick={() => handleDemoResponse("YES")}
                className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-green-600 hover:bg-green-700 text-white text-sm font-medium transition-colors"
              >
                <CheckCircle2 className="w-4 h-4" />
                Yes
              </button>
              <button
                onClick={() => handleDemoResponse("NO")}
                className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-sm font-medium transition-colors"
              >
                <XCircle className="w-4 h-4" />
                No
              </button>
            </div>
            <button
              onClick={() => { setShowDemoModal(false); setPendingStageId(null); }}
              className="mt-3 w-full text-center text-xs text-slate-400 hover:text-slate-600 py-1"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Closed Lost Reason Modal */}
      {showLostModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
          <div className="bg-white rounded-xl shadow-2xl p-6 max-w-md w-full mx-4">
            <h3 className="text-base font-semibold text-slate-900 mb-1 flex items-center gap-2">
              <XCircle className="w-5 h-5 text-red-600" />
              Mark as Closed Lost
            </h3>
            <p className="text-sm text-slate-500 mb-5">
              Capture why this deal was lost so we can learn from it.
            </p>

            <label className="block text-xs font-semibold text-slate-600 uppercase tracking-wide mb-1.5">
              Reason <span className="text-red-500">*</span>
            </label>
            <select
              value={lostReasonInput}
              onChange={(e) => setLostReasonInput(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-500 mb-4 text-sm"
            >
              <option value="">— Select a reason —</option>
              {LOST_REASONS.map((r) => (
                <option key={r} value={r}>{r}</option>
              ))}
            </select>

            <label className="block text-xs font-semibold text-slate-600 uppercase tracking-wide mb-1.5">
              Notes
            </label>
            <textarea
              value={lostNotesInput}
              onChange={(e) => setLostNotesInput(e.target.value)}
              rows={4}
              placeholder="Any extra detail that will help us understand what happened…"
              className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-500 text-sm resize-none"
            />

            <div className="flex gap-3 mt-5">
              <button
                onClick={() => {
                  setShowLostModal(false);
                  setPendingLostStageId(null);
                  setLostReasonInput("");
                  setLostNotesInput("");
                }}
                className="flex-1 px-4 py-2.5 rounded-lg border border-slate-300 text-slate-700 text-sm font-medium hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                onClick={handleLostSubmit}
                disabled={!lostReasonInput}
                className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-red-600 hover:bg-red-700 disabled:bg-red-300 disabled:cursor-not-allowed text-white text-sm font-medium transition-colors"
              >
                <XCircle className="w-4 h-4" />
                Mark as Lost
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Sales Room Modal */}
      <SalesRoomModal
        dealId={dealId}
        dealTitle={deal.title}
        companyName={deal.company?.name}
        open={showRoomModal}
        onClose={() => setShowRoomModal(false)}
      />

      <div className="p-8">
        <button
          onClick={() => router.back()}
          className="flex items-center gap-2 text-indigo-600 hover:text-indigo-700 mb-6 font-medium"
        >
          <ChevronLeft className="w-4 h-4" />
          Back
        </button>

        <div className="max-w-5xl">
          {/* Overview Card */}
          <div className="bg-white rounded-lg border border-slate-200 p-8 mb-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              {/* Left Column - Deal Info */}
              <div>
                <h3 className="text-sm font-semibold text-slate-700 uppercase tracking-wide mb-4">
                  Deal Information
                </h3>
                <div className="space-y-4">
                  {deal.value && (
                    <div className="flex items-start gap-3">
                      <DollarSign className="w-5 h-5 text-slate-400 mt-0.5 flex-shrink-0" />
                      <div>
                        <p className="text-sm text-slate-600">Total Value</p>
                        <p className="text-base font-medium text-slate-900">
                          £{deal.value.toLocaleString("en-GB", { minimumFractionDigits: 0, maximumFractionDigits: 2 })}
                        </p>
                        {weightedValue !== undefined && (
                          <p className="text-sm text-green-600">
                            £{weightedValue.toLocaleString("en-GB", { maximumFractionDigits: 0 })} weighted ({deal.stage.probability}%)
                          </p>
                        )}
                      </div>
                    </div>
                  )}

                  {(deal.weeklyRevenue !== undefined || deal.weeklyMargin !== undefined) && (
                    <div className="flex items-start gap-3">
                      <DollarSign className="w-5 h-5 text-slate-400 mt-0.5 flex-shrink-0" />
                      <div>
                        <p className="text-sm text-slate-600">Proposed Weekly</p>
                        <div className="flex items-baseline gap-3">
                          <p className="text-base font-medium text-slate-900">
                            {deal.weeklyRevenue !== undefined
                              ? `£${deal.weeklyRevenue.toLocaleString("en-GB", { maximumFractionDigits: 0 })}`
                              : "—"}
                            <span className="text-xs text-slate-400 ml-1">rev/wk</span>
                          </p>
                          <p className="text-base font-medium text-green-600">
                            {deal.weeklyMargin !== undefined
                              ? `£${deal.weeklyMargin.toLocaleString("en-GB", { maximumFractionDigits: 0 })}`
                              : "—"}
                            <span className="text-xs text-slate-400 ml-1">margin/wk</span>
                          </p>
                        </div>
                        {deal.weeklyRevenue !== undefined &&
                          deal.weeklyMargin !== undefined &&
                          deal.weeklyRevenue > 0 && (
                            <p className="text-xs text-slate-500 mt-0.5">
                              {((deal.weeklyMargin / deal.weeklyRevenue) * 100).toFixed(1)}% margin
                            </p>
                          )}
                      </div>
                    </div>
                  )}

                  {(deal.parcelsPerWeek !== undefined || deal.marginPerShipment !== undefined) && (
                    <div className="flex items-start gap-3">
                      <Package className="w-5 h-5 text-slate-400 mt-0.5 flex-shrink-0" />
                      <div>
                        <p className="text-sm text-slate-600">Volume</p>
                        <p className="text-base font-medium text-slate-900">
                          {deal.parcelsPerWeek !== undefined
                            ? `${deal.parcelsPerWeek.toLocaleString("en-GB")} parcels/wk`
                            : "—"}
                          {deal.marginPerShipment !== undefined && (
                            <span className="text-sm text-slate-500 ml-2">
                              · £{Number(deal.marginPerShipment).toFixed(2)} margin/parcel
                            </span>
                          )}
                        </p>
                      </div>
                    </div>
                  )}

                  {deal.googleFolderUrl && (
                    <div className="flex items-start gap-3">
                      <ExternalLink className="w-5 h-5 text-slate-400 mt-0.5 flex-shrink-0" />
                      <div>
                        <p className="text-sm text-slate-600">Google Folder</p>
                        <a
                          href={deal.googleFolderUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-sm text-indigo-600 hover:text-indigo-700 font-medium break-all"
                        >
                          {deal.googleFolderUrl}
                        </a>
                      </div>
                    </div>
                  )}

                  <div className="flex items-start gap-3">
                    <Target className="w-5 h-5 text-slate-400 mt-0.5 flex-shrink-0" />
                    <div>
                      <p className="text-sm text-slate-600">Probability</p>
                      <p className="text-base font-medium text-slate-900">
                        {deal.stage.probability}%
                        <span className="text-sm text-slate-400 ml-1">(from stage)</span>
                      </p>
                    </div>
                  </div>

                  {/* Demo Status */}
                  <div className="flex items-start gap-3">
                    <CheckCircle2 className="w-5 h-5 text-slate-400 mt-0.5 flex-shrink-0" />
                    <div>
                      <p className="text-sm text-slate-600 mb-1">Demo Status</p>
                      {demoStatusBadge()}
                    </div>
                  </div>
                </div>
              </div>

              {/* Right Column - Stage & Timeline */}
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
                          {stage.name} ({stage.probability}%)
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Time in current stage */}
                  <div className="flex items-center gap-2 px-3 py-2 bg-slate-50 rounded-lg border border-slate-200">
                    <Clock className="w-4 h-4 text-amber-500" />
                    <span className="text-sm text-slate-600">In this stage for</span>
                    <span className="text-sm font-semibold text-amber-600">
                      {getTimeInCurrentStage()}
                    </span>
                  </div>

                  {/* Closed Lost reason (only shown when the deal is in a Lost stage) */}
                  {deal.stage.isLost && deal.lostReason && (
                    <div className="px-3 py-2.5 bg-red-50 rounded-lg border border-red-200">
                      <div className="flex items-center gap-2 mb-1">
                        <XCircle className="w-4 h-4 text-red-600" />
                        <span className="text-xs font-semibold text-red-700 uppercase tracking-wide">
                          Lost Reason
                        </span>
                      </div>
                      <p className="text-sm font-medium text-red-900">{deal.lostReason}</p>
                      {deal.lostNotes && (
                        <p className="text-xs text-red-700 mt-1 whitespace-pre-wrap">{deal.lostNotes}</p>
                      )}
                    </div>
                  )}

                  {deal.expectedCloseDate && (
                    <div>
                      <p className="text-sm text-slate-600">Expected Close</p>
                      <p className="text-base font-medium text-slate-900">
                        {format(new Date(deal.expectedCloseDate), "dd MMMM yyyy")}
                      </p>
                    </div>
                  )}

                  <div>
                    <p className="text-sm text-slate-600">Created</p>
                    <p className="text-base font-medium text-slate-900">
                      {format(new Date(deal.createdAt), "dd MMMM yyyy 'at' HH:mm")}
                    </p>
                  </div>

                </div>
              </div>
            </div>

            {deal.offerNotes && (
              <div className="mt-8 pt-8 border-t border-slate-200">
                <h3 className="text-sm font-semibold text-slate-700 uppercase tracking-wide mb-3">
                  What We&apos;ve Offered
                </h3>
                <p className="text-slate-700 whitespace-pre-wrap">{deal.offerNotes}</p>
              </div>
            )}

            {deal.description && (
              <div className="mt-8 pt-8 border-t border-slate-200">
                <h3 className="text-sm font-semibold text-slate-700 uppercase tracking-wide mb-3">
                  Description
                </h3>
                <p className="text-slate-700 whitespace-pre-wrap">{deal.description}</p>
              </div>
            )}
          </div>

          {/* Stage History / Audit Trail */}
          <div className="bg-white rounded-lg border border-slate-200 p-8 mb-6">
            <h3 className="text-lg font-semibold text-slate-900 mb-6 flex items-center gap-2">
              <Clock className="w-5 h-5 text-slate-400" />
              Stage History
            </h3>

            {history.length === 0 ? (
              <div className="text-center py-8">
                <Clock className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                <p className="text-slate-500 text-sm">No stage changes recorded yet.</p>
                <p className="text-slate-400 text-xs mt-1">Stage transitions will be timestamped here automatically.</p>
              </div>
            ) : (
              <div className="relative">
                {/* Timeline line */}
                <div className="absolute left-[19px] top-2 bottom-2 w-0.5 bg-slate-200" />

                <div className="space-y-6">
                  {/* Deal created entry */}
                  <div className="flex items-start gap-4 relative">
                    <div className="w-10 h-10 rounded-full bg-indigo-100 border-2 border-indigo-300 flex items-center justify-center flex-shrink-0 z-10">
                      <div className="w-3 h-3 rounded-full bg-indigo-500" />
                    </div>
                    <div className="pt-1.5">
                      <p className="text-sm font-medium text-slate-900">Deal created</p>
                      <p className="text-xs text-slate-500">
                        {format(new Date(deal.createdAt), "dd MMM yyyy 'at' HH:mm:ss")}
                      </p>
                    </div>
                  </div>

                  {history.map((entry, idx) => {
                    const prevTimestamp = idx === 0
                      ? new Date(deal.createdAt)
                      : new Date(history[idx - 1].createdAt);
                    const currentTimestamp = new Date(entry.createdAt);
                    const durationMs = currentTimestamp.getTime() - prevTimestamp.getTime();
                    const durationDays = Math.floor(durationMs / (1000 * 60 * 60 * 24));
                    const durationHours = Math.floor((durationMs % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
                    const durationMins = Math.floor((durationMs % (1000 * 60 * 60)) / (1000 * 60));

                    let durationStr = "";
                    if (durationDays > 0) durationStr += `${durationDays}d `;
                    if (durationHours > 0) durationStr += `${durationHours}h `;
                    if (durationDays === 0 && durationMins > 0) durationStr += `${durationMins}m`;
                    if (!durationStr) durationStr = "< 1m";

                    // Colour the duration based on days stuck
                    let durationColour = "text-green-600"; // green = good
                    if (durationDays >= 7) durationColour = "text-red-600"; // red = bad, stuck
                    else if (durationDays >= 3) durationColour = "text-amber-600"; // amber = in progress

                    return (
                      <div key={entry.id} className="flex items-start gap-4 relative">
                        <div
                          className="w-10 h-10 rounded-full border-2 flex items-center justify-center flex-shrink-0 z-10"
                          style={{
                            backgroundColor: entry.toStage.colour + "20",
                            borderColor: entry.toStage.colour,
                          }}
                        >
                          <ArrowRight className="w-4 h-4" style={{ color: entry.toStage.colour }} />
                        </div>
                        <div className="flex-1 pt-0.5">
                          <div className="flex items-center gap-2 flex-wrap">
                            {entry.fromStage && (
                              <>
                                <span className="text-sm text-slate-600">{entry.fromStage.name}</span>
                                <ArrowRight className="w-3.5 h-3.5 text-slate-400" />
                              </>
                            )}
                            <span className="text-sm font-semibold text-slate-900">
                              {entry.toStage.name}
                            </span>
                            <span className={`text-xs font-medium ${durationColour} bg-slate-50 px-2 py-0.5 rounded`}>
                              {durationStr} in previous stage
                            </span>
                          </div>
                          <p className="text-xs text-slate-500 mt-1">
                            {format(currentTimestamp, "dd MMM yyyy 'at' HH:mm:ss")}
                            {entry.movedBy && ` · ${entry.movedBy.name}`}
                          </p>
                          {entry.note && (
                            <p className="text-xs text-slate-400 mt-0.5 italic">{entry.note}</p>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Company Card */}
          {deal.company && (
            <div className="bg-white rounded-lg border border-slate-200 p-8 mb-6">
              <div className="flex items-center justify-between mb-6">
                <h3 className="text-lg font-semibold text-slate-900 flex items-center gap-2">
                  <Building2 className="w-5 h-5 text-slate-400" />
                  Company
                </h3>
                <button
                  onClick={() => router.push(`/companies/${deal.company!.id}`)}
                  className="flex items-center gap-1.5 text-sm text-indigo-600 hover:text-indigo-700 font-medium"
                >
                  View Full Profile
                  <ExternalLink className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {/* Company Details */}
                <div>
                  <h4 className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-3">Details</h4>
                  <div className="space-y-2.5">
                    <div>
                      <button
                        onClick={() => router.push(`/companies/${deal.company!.id}`)}
                        className="text-base font-semibold text-indigo-600 hover:text-indigo-700 text-left"
                      >
                        {deal.company.name}
                      </button>
                      {deal.company.tradingName && deal.company.tradingName !== deal.company.name && (
                        <p className="text-sm text-slate-500">t/a {deal.company.tradingName}</p>
                      )}
                    </div>

                    {deal.company.leadPriority && (
                      <span className={`inline-block text-xs px-2 py-1 rounded font-medium ${priorityColour(deal.company.leadPriority)}`}>
                        {deal.company.leadPriority} Priority
                      </span>
                    )}

                    {deal.company.industry && (
                      <p className="text-sm text-slate-600">{deal.company.industry}</p>
                    )}

                    {deal.company.size && (
                      <p className="text-sm text-slate-600">
                        {({
                          SOLE_TRADER: "Sole Trader (1 employee)",
                          MICRO: "Micro (2-9 employees)",
                          SMALL: "Small (10-49 employees)",
                          MEDIUM: "Medium (50-249 employees)",
                          LARGE: "Large (250-999 employees)",
                          ENTERPRISE: "Enterprise (1,000+ employees)",
                        } as Record<string, string>)[deal.company.size] || deal.company.size.replace(/_/g, " ")}
                      </p>
                    )}

                    {deal.company.status && (
                      <Badge
                        variant={
                          deal.company.status === "CUSTOMER"
                            ? "success"
                            : deal.company.status === "ONBOARDING"
                            ? "info"
                            : deal.company.status === "QUALIFIED"
                            ? "info"
                            : deal.company.status === "PROSPECT"
                            ? "warning"
                            : deal.company.status === "LOST"
                            ? "error"
                            : "neutral"
                        }
                      >
                        {deal.company.status}
                      </Badge>
                    )}
                  </div>
                </div>

                {/* Contact Info */}
                <div>
                  <h4 className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-3">Contact</h4>
                  <div className="space-y-2.5">
                    {deal.company.mainPhone && (
                      <div className="flex items-center gap-2">
                        <Phone className="w-4 h-4 text-slate-400" />
                        <a href={`tel:${deal.company.mainPhone}`} className="text-sm text-indigo-600 hover:text-indigo-700">
                          {deal.company.mainPhone}
                        </a>
                      </div>
                    )}

                    {deal.company.mainEmail && (
                      <div className="flex items-center gap-2">
                        <Mail className="w-4 h-4 text-slate-400" />
                        <a href={`mailto:${deal.company.mainEmail}`} className="text-sm text-indigo-600 hover:text-indigo-700 truncate">
                          {deal.company.mainEmail}
                        </a>
                      </div>
                    )}

                    {deal.company.website && (
                      <div className="flex items-center gap-2">
                        <Globe className="w-4 h-4 text-slate-400" />
                        <a href={deal.company.website.startsWith("http") ? deal.company.website : `https://${deal.company.website}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-sm text-indigo-600 hover:text-indigo-700 truncate"
                        >
                          {deal.company.website}
                        </a>
                      </div>
                    )}

                    {deal.company.source && (
                      <p className="text-xs text-slate-500">Source: {deal.company.source}</p>
                    )}

                    {deal.company.ecommercePlatforms && deal.company.ecommercePlatforms.length > 0 && (
                      <div className="pt-1">
                        <p className="text-xs text-slate-500 mb-1.5">Ecommerce</p>
                        <div className="flex flex-wrap gap-1">
                          {deal.company.ecommercePlatforms.map((p) => (
                            <span key={p} className="text-xs px-2 py-0.5 rounded bg-purple-50 text-purple-700 border border-purple-100">
                              {p}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {/* Current Couriers */}
                <div>
                  <h4 className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-3">Shipping</h4>
                  <div className="space-y-2.5">
                    {deal.company.currentCouriers && deal.company.currentCouriers.length > 0 && (
                      <div>
                        <p className="text-xs text-slate-500 mb-1.5">Current Couriers</p>
                        <div className="flex flex-wrap gap-1">
                          {deal.company.currentCouriers.map((c) => (
                            <span key={c} className="text-xs px-2 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-200">
                              {c}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}

                    {deal.company.competitorPricing && (
                      <div className="p-2.5 bg-amber-50 border border-amber-100 rounded-lg">
                        <p className="text-xs text-amber-600 mb-0.5">Competitor Pricing</p>
                        <p className="text-sm text-amber-800">{deal.company.competitorPricing}</p>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* No Company Warning */}
          {!deal.company && (
            <div className="bg-amber-50 border border-amber-200 rounded-lg p-6 mb-6 flex items-center gap-4">
              <Building2 className="w-6 h-6 text-amber-500 flex-shrink-0" />
              <div>
                <p className="text-sm font-medium text-amber-800">No company assigned to this deal</p>
                <p className="text-sm text-amber-600">Edit this deal to link it to a company for better tracking.</p>
              </div>
            </div>
          )}

          {/* All Contacts Section */}
          {deal.company && deal.company.contacts && deal.company.contacts.length > 0 && (
            <div className="bg-white rounded-lg border border-slate-200 p-8 mb-6">
              <h3 className="text-lg font-semibold text-slate-900 mb-4 flex items-center gap-2">
                <Phone className="w-5 h-5 text-slate-400" />
                Contacts ({deal.company.contacts.length})
              </h3>
              <div className="divide-y divide-slate-100">
                {deal.company.contacts.map((c) => (
                  <div key={c.id} className="py-3 flex items-start justify-between gap-4 first:pt-0 last:pb-0">
                    <div className="min-w-0 flex-1">
                      <button
                        onClick={() => router.push(`/contacts/${c.id}`)}
                        className="text-sm font-semibold text-indigo-600 hover:text-indigo-700 text-left"
                      >
                        {c.firstName} {c.lastName}
                        {c.isPrimaryContact && (
                          <span className="ml-2 text-xs px-1.5 py-0.5 rounded bg-green-50 text-green-700 border border-green-100">
                            Primary
                          </span>
                        )}
                      </button>
                      {c.jobTitle && (
                        <p className="text-xs text-slate-500 mt-0.5">{c.jobTitle}</p>
                      )}
                    </div>
                    <div className="flex flex-col items-end gap-1 text-xs">
                      {c.email && (
                        <a href={`mailto:${c.email}`} className="flex items-center gap-1 text-indigo-600 hover:text-indigo-700">
                          <Mail className="w-3.5 h-3.5" />
                          {c.email}
                        </a>
                      )}
                      {(c.mobile || c.directPhone) && (
                        <a href={`tel:${c.mobile || c.directPhone}`} className="flex items-center gap-1 text-indigo-600 hover:text-indigo-700">
                          <Phone className="w-3.5 h-3.5" />
                          {c.mobile || c.directPhone}
                        </a>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Activities Section */}
          <div className="bg-white rounded-lg border border-slate-200 p-8">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-slate-900 flex items-center gap-2">
                <Clock className="w-5 h-5 text-slate-400" />
                Activities
              </h3>
              {deal.activities && deal.activities.length > 0 && (
                <p className="text-xs text-slate-500">
                  Last contact: {formatDistanceToNow(
                    new Date(
                      deal.activities.reduce((latest, a) => {
                        const t = new Date(a.completedAt || a.createdAt).getTime();
                        return t > latest ? t : latest;
                      }, 0)
                    ),
                    { addSuffix: true }
                  )}
                </p>
              )}
            </div>
            {!deal.activities || deal.activities.length === 0 ? (
              <p className="text-slate-500 text-center py-8 text-sm">No activities yet</p>
            ) : (
              <div className="divide-y divide-slate-100">
                {deal.activities.map((a) => (
                  <div key={a.id} className="py-3 first:pt-0 last:pb-0">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="text-xs px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-medium">
                          {a.type}
                        </span>
                        <p className="text-sm font-medium text-slate-900 truncate">{a.subject}</p>
                      </div>
                      <p className="text-xs text-slate-500 flex-shrink-0">
                        {format(new Date(a.completedAt || a.createdAt), "dd MMM yyyy")}
                      </p>
                    </div>
                    {a.description && (
                      <p className="text-sm text-slate-600 mt-1 whitespace-pre-wrap">{a.description}</p>
                    )}
                    {a.owner && (
                      <p className="text-xs text-slate-400 mt-1">by {a.owner.name}</p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
