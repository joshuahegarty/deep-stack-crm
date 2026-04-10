"use client";

import { useEffect, useState, useRef } from "react";
import Link from "next/link";
import PageHeader from "@/components/page-header";
import {
  Target, PoundSterling, TrendingUp, Trophy, BarChart3,
  ShieldCheck, CheckCircle, AlertTriangle, XCircle,
  Activity, ChevronRight, Clock, ArrowRight, Megaphone,
  AlertOctagon, User, Bell, AlertCircle, Building2 as Building2Icon,
  RefreshCw, Download
} from "lucide-react";
import { formatDistanceToNow, format } from "date-fns";

// ── Rainbow colours matching GHL dashboard ──
const RAINBOW = [
  "#ec4899", "#f97316", "#f59e0b", "#eab308", "#84cc16",
  "#22c55e", "#14b8a6", "#06b6d4", "#3b82f6", "#6366f1",
  "#8b5cf6", "#a855f7", "#10b981",
];

// ── Types ──

interface FunnelDeal {
  id: string;
  title: string;
  companyName: string;
  value: number;
  createdAt: string;
}

interface FunnelStage {
  id: string;
  name: string;
  order: number;
  colour: string;
  count: number;
  totalValue: number;
  deals: FunnelDeal[];
}

interface LeadSourceDeal {
  id: string;
  title: string;
  companyName: string;
  value: number;
  stageName: string;
  isWon: boolean;
  isLost: boolean;
}

interface LeadSource {
  source: string;
  total: number;
  won: number;
  lost: number;
  open: number;
  totalValue: number;
  wonValue: number;
  conversionRate: number | null;
  deals: LeadSourceDeal[];
}

interface StuckDeal {
  id: string;
  title: string;
  companyName: string;
  value: number;
  stageName: string;
  ownerName: string;
  daysInStage: number;
  stageEnteredAt: string;
}

interface StuckGroup {
  key: string;
  colour: string;
  threshold: number;
  stuckCount: number;
  deals: StuckDeal[];
}

interface DashboardData {
  period: { key: string; from: string; to: string };
  totalOpportunities: number;
  pipelineCount: number;
  onboardingCount: number;
  pipelineMargin: number;
  onboardingMargin: number;
  goLiveCount: number;
  goLiveMargin: number;
  lostInPeriodCount: number;
  winRate: number;
  wonCount: number;
  lostCount: number;
  avgDealMargin: number;
  dataCompleteness: {
    percentage: number;
    complete: number;
    total: number;
    missing: Record<string, number>;
  };
  funnelStages: FunnelStage[];
  leadSources: LeadSource[];
  stuckDeals: StuckGroup[];
  recentActivities: Array<{
    id: string;
    type: string;
    subject: string;
    dueDate: string | null;
    completedAt: string | null;
    owner: { name: string };
    contact?: { firstName: string; lastName: string } | null;
    company?: { name: string } | null;
  }>;
  upcomingActivities: Array<{
    id: string;
    type: string;
    subject: string;
    dueDate: string;
    completedAt: string | null;
    owner: { name: string };
    company?: { id: string; name: string } | null;
    deal?: { id: string; title: string; companyId: string | null } | null;
    contact?: { firstName: string; lastName: string } | null;
  }>;
  overdueTasks: Array<{
    id: string;
    type: string;
    subject: string;
    dueDate: string;
    owner: { name: string };
    company?: { id: string; name: string } | null;
    deal?: { id: string; title: string; companyId: string | null } | null;
    contact?: { firstName: string; lastName: string } | null;
  }>;
  todayTasks: Array<{
    id: string;
    type: string;
    subject: string;
    dueDate: string;
    owner: { name: string };
    company?: { id: string; name: string } | null;
    deal?: { id: string; title: string; companyId: string | null } | null;
    contact?: { firstName: string; lastName: string } | null;
  }>;
}

type TabId = "sales" | "marketing" | "stuck";

// ═══════════════════════════════════════════════════════════════════════════════
// SHARED COMPONENTS
// ═══════════════════════════════════════════════════════════════════════════════

function KpiCard({
  label, value, sub, icon, borderColour, children,
}: {
  label: string; value: string; sub: string; icon: React.ReactNode;
  borderColour?: string; children?: React.ReactNode;
}) {
  const [showTooltip, setShowTooltip] = useState(false);
  return (
    <div
      className="relative bg-white rounded-lg border border-slate-200 px-5 py-4 shadow-sm hover:shadow-md transition-shadow cursor-default"
      style={borderColour ? { borderColor: borderColour } : undefined}
      onMouseEnter={() => setShowTooltip(true)}
      onMouseLeave={() => setShowTooltip(false)}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-1 truncate">{label}</p>
          <p className="text-2xl font-bold text-slate-900 leading-tight">{value}</p>
          <p className="text-[11px] text-slate-500 mt-1 truncate">{sub}</p>
        </div>
        <div className="text-slate-300 flex-shrink-0">{icon}</div>
      </div>
      {showTooltip && children && (
        <div className="absolute left-0 top-full z-50 mt-1 bg-slate-900 text-white rounded-xl shadow-2xl p-4 min-w-[280px] max-w-[380px] max-h-[300px] overflow-y-auto text-xs">
          {children}
        </div>
      )}
    </div>
  );
}

function FunnelBar({ stage, maxCount, colourIndex }: { stage: FunnelStage; maxCount: number; colourIndex: number }) {
  const [showTooltip, setShowTooltip] = useState(false);
  const [flipUp, setFlipUp] = useState(false);
  const barRef = useRef<HTMLDivElement>(null);
  const pct = maxCount > 0 ? (stage.count / maxCount) * 100 : 0;
  const colour = RAINBOW[colourIndex % RAINBOW.length];

  const handleMouseEnter = () => {
    if (barRef.current) {
      const rect = barRef.current.getBoundingClientRect();
      // If less than 320px of space below the bar, flip tooltip above
      setFlipUp(window.innerHeight - rect.bottom < 320);
    }
    setShowTooltip(true);
  };

  return (
    <div
      ref={barRef}
      className="relative flex items-center gap-3 group"
      onMouseEnter={handleMouseEnter}
      onMouseLeave={() => setShowTooltip(false)}
    >
      <div className="w-44 flex-shrink-0 text-right">
        <span className="text-xs font-medium text-slate-700">{stage.name}</span>
      </div>
      <div className="flex-1 h-7 bg-slate-100 rounded-md overflow-hidden relative">
        <div
          className="h-full rounded-md flex items-center px-2.5 transition-all duration-300 min-w-[28px]"
          style={{ width: `${Math.max(pct, 4)}%`, backgroundColor: colour }}
        >
          <span className="text-white text-xs font-bold drop-shadow-sm">{stage.count}</span>
        </div>
      </div>
      <div className="w-32 flex-shrink-0 text-xs">
        <span className="font-semibold text-slate-900">
          £{stage.totalValue.toLocaleString("en-GB", { maximumFractionDigits: 0 })}
        </span>
        <span className="text-slate-400 ml-1">· {stage.count} {stage.count === 1 ? "deal" : "deals"}</span>
      </div>
      {showTooltip && (
        <div className={`absolute left-44 z-50 ml-3 bg-slate-900 text-white rounded-xl shadow-2xl p-4 min-w-[340px] max-h-[300px] overflow-y-auto text-xs ${flipUp ? "bottom-full mb-1" : "top-full mt-1"}`}>
          <h4 className="font-semibold text-sm mb-3" style={{ color: colour }}>
            {stage.name} — {stage.count} {stage.count === 1 ? "deal" : "deals"}
          </h4>
          {stage.deals.length > 0 ? (
            <table className="w-full">
              <thead>
                <tr className="text-slate-400">
                  <th className="text-left pb-2 font-medium">Business</th>
                  <th className="text-right pb-2 font-medium">Margin</th>
                  <th className="text-right pb-2 font-medium">Age</th>
                </tr>
              </thead>
              <tbody>
                {stage.deals.map((d) => (
                  <tr key={d.id} className="border-t border-slate-700">
                    <td className="py-1.5 pr-3">{d.companyName}</td>
                    <td className="py-1.5 text-right whitespace-nowrap">
                      {d.value > 0 ? `£${d.value.toLocaleString("en-GB", { maximumFractionDigits: 0 })}` : "—"}
                    </td>
                    <td className="py-1.5 text-right whitespace-nowrap text-amber-300">
                      {formatDistanceToNow(new Date(d.createdAt), { addSuffix: false })}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <p className="text-slate-400 text-center py-4">No deals in this stage</p>
          )}
        </div>
      )}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// TAB: SALES
// ═══════════════════════════════════════════════════════════════════════════════

function DealListTable({ deals, colour, title }: {
  deals: Array<{ companyName: string; value: number }>;
  colour?: string;
  title: string;
}) {
  if (deals.length === 0) {
    return <p className="text-slate-400 text-center py-2">No deals</p>;
  }
  return (
    <>
      <h4 className="font-semibold text-sm mb-2" style={{ color: colour || "#818cf8" }}>{title}</h4>
      <table className="w-full">
        <thead>
          <tr className="text-slate-400">
            <th className="text-left pb-1.5 font-medium">Business</th>
            <th className="text-right pb-1.5 font-medium">Margin</th>
          </tr>
        </thead>
        <tbody>
          {deals.map((d, i) => (
            <tr key={i} className="border-t border-slate-700">
              <td className="py-1 pr-3">{d.companyName}</td>
              <td className="py-1 text-right whitespace-nowrap">
                {d.value > 0 ? `£${d.value.toLocaleString("en-GB", { maximumFractionDigits: 0 })}` : "—"}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}

type PeriodKey = "day" | "week" | "month" | "quarter" | "custom";

function SalesTab({
  data,
  period,
  setPeriod,
  customFrom,
  setCustomFrom,
  customTo,
  setCustomTo,
}: {
  data: DashboardData;
  period: PeriodKey;
  setPeriod: (p: PeriodKey) => void;
  customFrom: string;
  setCustomFrom: (v: string) => void;
  customTo: string;
  setCustomTo: (v: string) => void;
}) {
  // Reverse funnel: Go Live at top, Inbound at bottom — money-making stages first
  const reversedStages = [...data.funnelStages].reverse();
  const maxCount = Math.max(...data.funnelStages.map((s) => s.count), 1);
  const compPct = data.dataCompleteness.percentage;
  const compColour = compPct >= 90 ? "#22c55e" : compPct >= 70 ? "#f59e0b" : "#ef4444";

  // Classify funnel stages into pipeline vs onboarding (matching API logic)
  // NB: the API now excludes Long Term Revisit and Go Live from funnelStages,
  // so "onboarding" here is effectively empty — kept for backwards compatibility.
  const onboardingKeywords = ["assigned to onboarding", "go live date set", "go live"];
  const onboardingStages = data.funnelStages.filter((s) =>
    onboardingKeywords.some((kw) => s.name.toLowerCase().includes(kw))
  );
  const pipelineStages = data.funnelStages.filter((s) =>
    !onboardingKeywords.some((kw) => s.name.toLowerCase().includes(kw))
  );

  const allDeals = data.funnelStages.flatMap((s) => s.deals.map((d) => ({ companyName: d.companyName, value: d.value })));
  const pipelineDeals = pipelineStages.flatMap((s) => s.deals.map((d) => ({ companyName: d.companyName, value: d.value })));
  const onboardingDeals = onboardingStages.flatMap((s) => s.deals.map((d) => ({ companyName: d.companyName, value: d.value })));

  const periodLabel: Record<PeriodKey, string> = {
    day: "today",
    week: "this week",
    month: "this month",
    quarter: "this quarter",
    custom: "custom range",
  };

  // Won/lost deals from lead sources
  const wonDeals: Array<{ companyName: string; value: number }> = [];
  const lostDeals: Array<{ companyName: string; value: number }> = [];
  data.leadSources.forEach((ls) => {
    ls.deals.forEach((d) => {
      if (d.isWon) wonDeals.push({ companyName: d.companyName, value: d.value });
      if (d.isLost) lostDeals.push({ companyName: d.companyName, value: d.value });
    });
  });

  return (
    <>
      {/* Period selector */}
      <div className="flex items-center justify-between flex-wrap gap-3 mb-4">
        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Go Live period:</span>
          <div className="inline-flex rounded-lg border border-slate-200 bg-white overflow-hidden shadow-sm">
            {(["day", "week", "month", "quarter", "custom"] as PeriodKey[]).map((p) => (
              <button
                key={p}
                onClick={() => setPeriod(p)}
                className={`px-3 py-1.5 text-xs font-medium capitalize transition-colors ${
                  period === p
                    ? "bg-indigo-600 text-white"
                    : "text-slate-600 hover:bg-slate-50"
                }`}
              >
                {p}
              </button>
            ))}
          </div>
          {period === "custom" && (
            <div className="flex items-center gap-1.5">
              <input
                type="date"
                value={customFrom}
                onChange={(e) => setCustomFrom(e.target.value)}
                className="px-2 py-1 text-xs border border-slate-200 rounded-md bg-white"
              />
              <span className="text-xs text-slate-400">→</span>
              <input
                type="date"
                value={customTo}
                onChange={(e) => setCustomTo(e.target.value)}
                className="px-2 py-1 text-xs border border-slate-200 rounded-md bg-white"
              />
            </div>
          )}
        </div>
        <div className="text-xs text-slate-500">
          Showing Go Live for <span className="font-semibold text-slate-700">{periodLabel[period]}</span>
          {data.period?.from && period !== "custom" && (
            <span className="text-slate-400 ml-1">
              ({format(new Date(data.period.from), "d MMM")} – {format(new Date(data.period.to), "d MMM")})
            </span>
          )}
        </div>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3 mb-5">
        <KpiCard label="Total Opportunities" value={data.totalOpportunities.toLocaleString()}
          sub={`${data.pipelineCount} in pipeline`}
          icon={<Target className="w-6 h-6" />}
        >
          <DealListTable deals={allDeals} title={`All Open Deals (${allDeals.length})`} colour="#818cf8" />
        </KpiCard>

        <KpiCard label="Pipeline Margin"
          value={`£${data.pipelineMargin.toLocaleString("en-GB", { maximumFractionDigits: 0 })}`}
          sub={`${data.pipelineCount} active leads`}
          icon={<PoundSterling className="w-6 h-6" />}
        >
          <DealListTable deals={pipelineDeals} title={`Pipeline Deals (${pipelineDeals.length})`} colour="#3b82f6" />
        </KpiCard>

        <KpiCard label={`Go Live Margin (${periodLabel[period]})`}
          value={`£${data.goLiveMargin.toLocaleString("en-GB", { maximumFractionDigits: 0 })}`}
          sub={`${data.goLiveCount} gone live ${periodLabel[period]}`}
          icon={<TrendingUp className="w-6 h-6" />}
          borderColour="#22c55e"
        >
          <DealListTable deals={onboardingDeals} title={`Go Live Deals (${data.goLiveCount})`} colour="#22c55e" />
        </KpiCard>

        <KpiCard label={`Win Rate (${periodLabel[period]})`} value={`${data.winRate.toFixed(1)}%`}
          sub={`${data.goLiveCount} live vs ${data.lostInPeriodCount} lost`}
          icon={<Trophy className="w-6 h-6" />}
        >
          {wonDeals.length > 0 && <DealListTable deals={wonDeals} title={`Won (${wonDeals.length})`} colour="#22c55e" />}
          {lostDeals.length > 0 && (
            <div className={wonDeals.length > 0 ? "mt-3 pt-3 border-t border-slate-700" : ""}>
              <DealListTable deals={lostDeals} title={`Lost (${lostDeals.length})`} colour="#ef4444" />
            </div>
          )}
          {wonDeals.length === 0 && lostDeals.length === 0 && (
            <p className="text-slate-400 text-center py-2">No decided deals yet</p>
          )}
        </KpiCard>

        <KpiCard label="Avg Deal Margin"
          value={`£${data.avgDealMargin.toLocaleString("en-GB", { maximumFractionDigits: 0 })}`}
          sub={`avg over ${data.goLiveCount} gone live`}
          icon={<BarChart3 className="w-6 h-6" />}
        >
          <DealListTable deals={onboardingDeals} title={`Go Live Deals (${data.goLiveCount})`} colour="#8b5cf6" />
        </KpiCard>

        <KpiCard label="Data Completeness" value={`${compPct}%`}
          sub={`${data.dataCompleteness.complete} of ${data.dataCompleteness.total} fully complete`}
          icon={<ShieldCheck className="w-6 h-6" />} borderColour={compColour}
        >
          <h4 className="font-semibold mb-3" style={{ color: compColour }}>
            Data Completeness — {compPct}%
          </h4>
          <p className="text-slate-300 mb-3">
            Checked against 5 criteria on {data.dataCompleteness.total} open deals:
          </p>
          <div className="space-y-2">
            {[
              { key: "name", label: "Business Name" },
              { key: "source", label: "Lead Source" },
              { key: "owner", label: "Deal Owner" },
              { key: "email", label: "Email Address" },
              { key: "phone", label: "Phone Number" },
            ].map((field) => {
              const missing = data.dataCompleteness.missing[field.key] || 0;
              const present = data.dataCompleteness.total - missing;
              const fieldPct = data.dataCompleteness.total > 0 ? Math.round((present / data.dataCompleteness.total) * 100) : 0;
              const fieldColour = fieldPct >= 90 ? "#22c55e" : fieldPct >= 70 ? "#f59e0b" : "#ef4444";
              return (
                <div key={field.key} className="flex items-center gap-2">
                  {missing === 0 ? <CheckCircle className="w-3.5 h-3.5 text-green-400 flex-shrink-0" />
                    : missing <= 2 ? <AlertTriangle className="w-3.5 h-3.5 text-amber-400 flex-shrink-0" />
                    : <XCircle className="w-3.5 h-3.5 text-red-400 flex-shrink-0" />}
                  <span className="flex-1">{field.label}</span>
                  <span style={{ color: fieldColour }} className="font-semibold">{fieldPct}%</span>
                  {missing > 0 && <span className="text-slate-500">({missing} missing)</span>}
                </div>
              );
            })}
          </div>
        </KpiCard>
      </div>

      {/* Pipeline Funnel */}
      <div className="bg-white rounded-xl border border-slate-200 mb-6 overflow-hidden">
        <div className="px-5 py-3 border-b border-slate-200">
          <h2 className="text-sm font-semibold text-slate-900">Pipeline Funnel</h2>
        </div>
        <div className="px-5 py-3 space-y-1.5">
          {reversedStages.map((stage) => {
            // Use original index for consistent rainbow colours per stage
            const originalIndex = data.funnelStages.findIndex((s) => s.id === stage.id);
            return (
              <FunnelBar key={stage.id} stage={stage} maxCount={maxCount} colourIndex={originalIndex} />
            );
          })}
        </div>
      </div>

      {/* Activities */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-xl border border-slate-200 p-6">
          <h2 className="text-base font-semibold text-slate-900 mb-4">Upcoming Tasks</h2>
          <div className="space-y-3">
            {data.upcomingActivities.length > 0 ? data.upcomingActivities.slice(0, 5).map((a) => {
              const companyId = a.company?.id || a.deal?.companyId;
              const companyName = a.company?.name || undefined;
              return (
                <div key={a.id} className="flex items-center gap-3 pb-3 border-b border-slate-100 last:border-b-0">
                  <ChevronRight className="w-4 h-4 text-amber-500 flex-shrink-0" />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-slate-900 truncate">{a.subject}</p>
                    <div className="flex items-center gap-2">
                      {companyId && companyName ? (
                        <Link
                          href={`/companies/${companyId}`}
                          className="text-xs text-indigo-600 hover:text-indigo-800 font-medium hover:underline"
                        >
                          {companyName}
                        </Link>
                      ) : a.contact ? (
                        <span className="text-xs text-slate-500">
                          {a.contact.firstName} {a.contact.lastName}
                        </span>
                      ) : null}
                      <span className="text-xs text-slate-400">
                        {formatDistanceToNow(new Date(a.dueDate), { addSuffix: true })}
                      </span>
                    </div>
                  </div>
                </div>
              );
            }) : <p className="text-sm text-slate-500 text-center py-4">No upcoming tasks</p>}
          </div>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-6">
          <h2 className="text-base font-semibold text-slate-900 mb-4">Recent Activity</h2>
          <div className="space-y-3">
            {data.recentActivities.length > 0 ? data.recentActivities.slice(0, 5).map((a) => (
              <div key={a.id} className="flex items-center gap-3 pb-3 border-b border-slate-100 last:border-b-0">
                <Activity className="w-4 h-4 text-indigo-500 flex-shrink-0" />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-slate-900 truncate">{a.subject}</p>
                  <p className="text-xs text-slate-500">
                    {a.contact ? `${a.contact.firstName} ${a.contact.lastName}` : a.company?.name || "General"}
                  </p>
                </div>
              </div>
            )) : <p className="text-sm text-slate-500 text-center py-4">No recent activities</p>}
          </div>
        </div>
      </div>
    </>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// TAB: MARKETING (Lead Source Conversion)
// ═══════════════════════════════════════════════════════════════════════════════

function MarketingTab({ data }: { data: DashboardData }) {
  const [expandedSource, setExpandedSource] = useState<string | null>(null);

  const totalDeals = data.leadSources.reduce((s, ls) => s + ls.total, 0);
  const totalWon = data.leadSources.reduce((s, ls) => s + ls.won, 0);
  const totalLost = data.leadSources.reduce((s, ls) => s + ls.lost, 0);
  const totalValue = data.leadSources.reduce((s, ls) => s + ls.totalValue, 0);
  const totalWonValue = data.leadSources.reduce((s, ls) => s + ls.wonValue, 0);
  const overallConversion = totalWon + totalLost > 0 ? (totalWon / (totalWon + totalLost)) * 100 : 0;

  return (
    <>
      {/* Summary KPIs */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-5">
        <KpiCard label="Total Leads" value={totalDeals.toLocaleString()}
          sub={`across ${data.leadSources.length} sources`}
          icon={<Megaphone className="w-6 h-6" />}
        />
        <KpiCard label="Overall Conversion"
          value={`${overallConversion.toFixed(1)}%`}
          sub={`${totalWon} won / ${totalWon + totalLost} decided`}
          icon={<Trophy className="w-6 h-6" />}
        />
        <KpiCard label="Total Pipeline Value"
          value={`£${totalValue.toLocaleString("en-GB", { maximumFractionDigits: 0 })}`}
          sub="across all sources"
          icon={<PoundSterling className="w-6 h-6" />}
        />
        <KpiCard label="Won Value"
          value={`£${totalWonValue.toLocaleString("en-GB", { maximumFractionDigits: 0 })}`}
          sub={`from ${totalWon} converted deals`}
          icon={<TrendingUp className="w-6 h-6" />}
        />
      </div>

      {/* Lead Source Table */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="px-6 py-5 border-b border-slate-200">
          <h2 className="text-base font-semibold text-slate-900">Lead Source Conversion</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="bg-slate-50 text-xs font-semibold text-slate-500 uppercase tracking-wider">
                <th className="text-left px-6 py-3">Source</th>
                <th className="text-center px-4 py-3">Total</th>
                <th className="text-center px-4 py-3">Won</th>
                <th className="text-center px-4 py-3">Lost</th>
                <th className="text-center px-4 py-3">Open</th>
                <th className="text-right px-4 py-3">Total Value</th>
                <th className="text-right px-4 py-3">Won Value</th>
                <th className="text-center px-6 py-3">Conversion</th>
              </tr>
            </thead>
            <tbody>
              {data.leadSources.map((ls, idx) => {
                const convColour = ls.conversionRate === null
                  ? "text-slate-400"
                  : ls.conversionRate >= 50
                  ? "text-green-600"
                  : ls.conversionRate >= 25
                  ? "text-amber-600"
                  : "text-red-600";

                const isExpanded = expandedSource === ls.source;
                const barColour = RAINBOW[idx % RAINBOW.length];

                return (
                  <tr key={ls.source} className="border-t border-slate-100 hover:bg-slate-50 cursor-pointer group"
                    onClick={() => setExpandedSource(isExpanded ? null : ls.source)}
                  >
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <div className="w-3 h-3 rounded-full flex-shrink-0" style={{ backgroundColor: barColour }} />
                        <div>
                          <p className="text-sm font-semibold text-slate-900">{ls.source}</p>
                          {isExpanded && ls.deals.length > 0 && (
                            <div className="mt-3 space-y-1.5">
                              {ls.deals.map((d) => (
                                <div key={d.id} className="flex items-center gap-2 text-xs">
                                  {d.isWon ? (
                                    <CheckCircle className="w-3.5 h-3.5 text-green-500 flex-shrink-0" />
                                  ) : d.isLost ? (
                                    <XCircle className="w-3.5 h-3.5 text-red-500 flex-shrink-0" />
                                  ) : (
                                    <Clock className="w-3.5 h-3.5 text-amber-500 flex-shrink-0" />
                                  )}
                                  <span className="text-slate-700">{d.companyName}</span>
                                  <span className="text-slate-400">·</span>
                                  <span className="text-slate-500">{d.stageName}</span>
                                  {d.value > 0 && (
                                    <>
                                      <span className="text-slate-400">·</span>
                                      <span className="font-medium text-slate-700">
                                        £{d.value.toLocaleString("en-GB", { maximumFractionDigits: 0 })}
                                      </span>
                                    </>
                                  )}
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="text-center px-4 py-4 text-sm font-semibold text-slate-900">{ls.total}</td>
                    <td className="text-center px-4 py-4 text-sm font-semibold text-green-600">{ls.won}</td>
                    <td className="text-center px-4 py-4 text-sm font-semibold text-red-600">{ls.lost}</td>
                    <td className="text-center px-4 py-4 text-sm text-amber-600">{ls.open}</td>
                    <td className="text-right px-4 py-4 text-sm text-slate-700">
                      £{ls.totalValue.toLocaleString("en-GB", { maximumFractionDigits: 0 })}
                    </td>
                    <td className="text-right px-4 py-4 text-sm font-semibold text-green-700">
                      £{ls.wonValue.toLocaleString("en-GB", { maximumFractionDigits: 0 })}
                    </td>
                    <td className="text-center px-6 py-4">
                      {ls.conversionRate !== null ? (
                        <div className="flex flex-col items-center gap-1">
                          <span className={`text-sm font-bold ${convColour}`}>
                            {ls.conversionRate.toFixed(0)}%
                          </span>
                          <div className="w-16 h-2 rounded-full bg-slate-200 overflow-hidden">
                            <div
                              className="h-full rounded-full transition-all"
                              style={{
                                width: `${ls.conversionRate}%`,
                                backgroundColor: ls.conversionRate >= 50 ? "#22c55e" : ls.conversionRate >= 25 ? "#f59e0b" : "#ef4444",
                              }}
                            />
                          </div>
                        </div>
                      ) : (
                        <span className="text-xs text-slate-400">No outcome yet</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>

            {/* Totals row */}
            <tfoot>
              <tr className="border-t-2 border-slate-300 bg-slate-50 font-semibold text-sm">
                <td className="px-6 py-4 text-slate-900">All Sources</td>
                <td className="text-center px-4 py-4 text-slate-900">{totalDeals}</td>
                <td className="text-center px-4 py-4 text-green-600">{totalWon}</td>
                <td className="text-center px-4 py-4 text-red-600">{totalLost}</td>
                <td className="text-center px-4 py-4 text-amber-600">{totalDeals - totalWon - totalLost}</td>
                <td className="text-right px-4 py-4 text-slate-900">
                  £{totalValue.toLocaleString("en-GB", { maximumFractionDigits: 0 })}
                </td>
                <td className="text-right px-4 py-4 text-green-700">
                  £{totalWonValue.toLocaleString("en-GB", { maximumFractionDigits: 0 })}
                </td>
                <td className="text-center px-6 py-4">
                  <span className={`font-bold ${overallConversion >= 50 ? "text-green-600" : overallConversion >= 25 ? "text-amber-600" : "text-red-600"}`}>
                    {overallConversion.toFixed(0)}%
                  </span>
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>
    </>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// TAB: STUCK DEALS
// ═══════════════════════════════════════════════════════════════════════════════

function StuckDealsTab({ data }: { data: DashboardData }) {
  const totalStuck = data.stuckDeals.reduce((s, g) => s + g.stuckCount, 0);
  const totalStuckValue = data.stuckDeals.reduce(
    (s, g) => s + g.deals.reduce((ds, d) => ds + d.value, 0), 0
  );

  return (
    <>
      {/* Summary */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-5">
        <KpiCard label="Total Stuck" value={totalStuck.toLocaleString()}
          sub="deals over 7 days in stage"
          icon={<AlertOctagon className="w-6 h-6" />}
          borderColour={totalStuck > 0 ? "#ef4444" : "#22c55e"}
        />
        <KpiCard label="At-Risk Value"
          value={`£${totalStuckValue.toLocaleString("en-GB", { maximumFractionDigits: 0 })}`}
          sub="margin stuck in pipeline"
          icon={<PoundSterling className="w-6 h-6" />}
        />
        {data.stuckDeals.slice(0, 2).map((g) => (
          <KpiCard key={g.key} label={`Stuck in ${g.key}`}
            value={g.stuckCount.toLocaleString()}
            sub={g.stuckCount === 0 ? "All clear" : `${g.stuckCount} over ${g.threshold} days`}
            icon={<Clock className="w-6 h-6" />}
            borderColour={g.stuckCount > 0 ? g.colour : undefined}
          />
        ))}
      </div>

      {/* Stuck Groups */}
      <div className="space-y-6">
        {data.stuckDeals.map((group) => (
          <div
            key={group.key}
            className="bg-white rounded-xl border border-slate-200 overflow-hidden"
            style={{ borderLeftWidth: "4px", borderLeftColor: group.colour }}
          >
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <h3 className="text-sm font-semibold text-slate-900">
                  Stuck in {group.key} Stage
                </h3>
                <span className="text-xs font-medium text-slate-500">({group.threshold}+ days)</span>
                {group.stuckCount > 0 && (
                  <span
                    className="text-xs font-bold text-white px-2 py-0.5 rounded-full"
                    style={{ backgroundColor: group.colour }}
                  >
                    {group.stuckCount}
                  </span>
                )}
              </div>
            </div>

            {group.deals.length === 0 ? (
              <div className="px-6 py-5 flex items-center gap-2">
                <CheckCircle className="w-4 h-4 text-green-500" />
                <span className="text-sm font-medium text-green-700">
                  All clear — no deals stuck here over {group.threshold} days
                </span>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="bg-slate-50 text-xs font-semibold text-slate-500 uppercase tracking-wider">
                      <th className="text-left px-6 py-3">Business</th>
                      <th className="text-left px-4 py-3">Stage</th>
                      <th className="text-left px-4 py-3">Owner</th>
                      <th className="text-right px-4 py-3">Margin</th>
                      <th className="text-center px-6 py-3">Days Stuck</th>
                    </tr>
                  </thead>
                  <tbody>
                    {group.deals.map((d) => {
                      const dayColour =
                        d.daysInStage >= 14 ? "text-red-600 bg-red-50"
                        : d.daysInStage >= 10 ? "text-amber-600 bg-amber-50"
                        : "text-amber-600 bg-amber-50";

                      return (
                        <tr key={d.id} className="border-t border-slate-100 hover:bg-slate-50">
                          <td className="px-6 py-3">
                            <p className="text-sm font-semibold text-slate-900">{d.companyName}</p>
                            <p className="text-xs text-slate-500">{d.title}</p>
                          </td>
                          <td className="px-4 py-3 text-sm text-slate-700">{d.stageName}</td>
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-1.5">
                              <User className="w-3.5 h-3.5 text-slate-400" />
                              <span className="text-sm text-slate-700">{d.ownerName}</span>
                            </div>
                          </td>
                          <td className="px-4 py-3 text-right text-sm font-semibold text-slate-900">
                            {d.value > 0
                              ? `£${d.value.toLocaleString("en-GB", { maximumFractionDigits: 0 })}`
                              : "—"}
                          </td>
                          <td className="px-6 py-3 text-center">
                            <span className={`inline-flex items-center gap-1 text-sm font-bold px-2.5 py-1 rounded-full ${dayColour}`}>
                              <Clock className="w-3.5 h-3.5" />
                              {d.daysInStage}d
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        ))}
      </div>
    </>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// MAIN DASHBOARD
// ═══════════════════════════════════════════════════════════════════════════════

const TABS: { id: TabId; label: string; icon: React.ReactNode }[] = [
  { id: "sales", label: "Sales", icon: <BarChart3 className="w-4 h-4" /> },
  { id: "marketing", label: "Marketing", icon: <Megaphone className="w-4 h-4" /> },
  { id: "stuck", label: "Stuck Deals", icon: <AlertOctagon className="w-4 h-4" /> },
];

export default function Dashboard() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<TabId>("sales");
  const [urgentExpanded, setUrgentExpanded] = useState(true);
  // Period filter for Go Live KPI: day | week | month | quarter | custom
  const [period, setPeriod] = useState<"day" | "week" | "month" | "quarter" | "custom">("month");
  const [customFrom, setCustomFrom] = useState<string>("");
  const [customTo, setCustomTo] = useState<string>("");

  // GHL sync state
  const [ghlStatus, setGhlStatus] = useState<{
    lastSyncAt?: string | null;
    lastSyncOk?: boolean;
    lastError?: string | null;
    createdCount?: number;
    skippedCount?: number;
  } | null>(null);
  const [ghlSyncing, setGhlSyncing] = useState(false);
  const [ghlToast, setGhlToast] = useState<{ tone: "success" | "error"; message: string } | null>(null);

  // Load GHL sync status on mount
  useEffect(() => {
    fetch("/api/integrations/ghl/sync")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => data?.status && setGhlStatus(data.status))
      .catch(() => {});
  }, []);

  const wipeGhlData = async () => {
    if (!confirm("⚠️ This will PERMANENTLY delete ALL deals, contacts, companies, activities and notes. Users, pipeline stages and tags will be kept. This cannot be undone. Continue?")) {
      return;
    }
    if (!confirm("Are you absolutely sure? Type OK in the next prompt to proceed.")) {
      return;
    }
    const typed = prompt("Type WIPE to confirm:");
    if (typed !== "WIPE") {
      setGhlToast({ tone: "error", message: "Wipe cancelled." });
      setTimeout(() => setGhlToast(null), 5000);
      return;
    }
    setGhlSyncing(true);
    setGhlToast(null);
    try {
      const res = await fetch("/api/integrations/ghl/wipe?confirm=YES", { method: "POST" });
      const data = await res.json();
      if (res.ok && data.ok) {
        const d = data.deleted;
        setGhlToast({
          tone: "success",
          message: `Wiped — ${d.deals} deals, ${d.contacts} contacts, ${d.companies} companies, ${d.activities} activities.`,
        });
        // Refresh dashboard
        setTimeout(() => window.location.reload(), 1200);
      } else {
        setGhlToast({ tone: "error", message: data.error || "Wipe failed" });
      }
    } catch (err) {
      setGhlToast({
        tone: "error",
        message: err instanceof Error ? err.message : "Wipe failed",
      });
    } finally {
      setGhlSyncing(false);
      setTimeout(() => setGhlToast(null), 8000);
    }
  };

  const runGhlSync = async (full: boolean = false) => {
    if (full && !confirm("Run a FULL import from GHL? This pulls every opportunity in every pipeline, not just new ones since the last sync. Existing deals will be updated in place.")) {
      return;
    }
    setGhlSyncing(true);
    setGhlToast(null);
    try {
      const url = full
        ? "/api/integrations/ghl/sync?full=true"
        : "/api/integrations/ghl/sync";
      const res = await fetch(url, { method: "POST" });
      const data = await res.json();
      if (res.ok && data.result?.ok) {
        setGhlStatus(data.status);
        const r = data.result;
        const unmapped = r.unmappedStages || {};
        const unmappedEntries = Object.entries(unmapped) as Array<[string, number]>;
        const unmappedCount = unmappedEntries.reduce((sum, [, n]) => sum + n, 0);
        let message = `GHL ${full ? "full import" : "sync"} complete — ${r.created} created, ${r.updated || 0} updated, ${r.skipped} skipped, ${r.fetched} fetched${typeof r.pruned === "number" ? `, ${r.pruned} pruned` : ""}.`;
        if (unmappedCount > 0) {
          const top = unmappedEntries
            .sort((a, b) => b[1] - a[1])
            .slice(0, 5)
            .map(([name, n]) => `${name} (${n})`)
            .join(", ");
          message += ` ⚠️ ${unmappedCount} deals had no matching CRM stage and landed in Inbound: ${top}`;
        }
        setGhlToast({
          tone: unmappedCount > 0 ? "error" : "success",
          message,
        });
      } else {
        const errMsg = data.result?.errors?.[0] || data.error || "GHL sync failed";
        setGhlToast({ tone: "error", message: errMsg });
      }
    } catch (err) {
      setGhlToast({
        tone: "error",
        message: err instanceof Error ? err.message : "GHL sync failed",
      });
    } finally {
      setGhlSyncing(false);
      setTimeout(() => setGhlToast(null), 20000);
    }
  };

  useEffect(() => {
    // Don't fetch custom until both dates are filled in
    if (period === "custom" && (!customFrom || !customTo)) return;
    const params = new URLSearchParams({ period });
    if (period === "custom") {
      params.set("from", new Date(customFrom).toISOString());
      params.set("to", new Date(customTo).toISOString());
    }
    setLoading(true);
    fetch(`/api/dashboard?${params.toString()}`)
      .then((res) => {
        if (!res.ok) throw new Error("Failed to fetch dashboard data");
        return res.json();
      })
      .then(setData)
      .catch((err) =>
        setError(err instanceof Error ? err.message : "An error occurred")
      )
      .finally(() => setLoading(false));
  }, [period, customFrom, customTo]);

  if (loading) {
    return (
      <div className="p-8">
        <div className="h-12 bg-slate-200 rounded animate-pulse mb-6" />
        <div className="grid grid-cols-6 gap-4 mb-8">
          {[...Array(6)].map((_, i) => (
            <div key={i} className="h-28 bg-slate-200 rounded animate-pulse" />
          ))}
        </div>
        <div className="h-96 bg-slate-200 rounded animate-pulse" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="p-8">
        <div className="bg-red-50 border border-red-200 rounded-lg p-4 text-red-800">
          {error || "Failed to load dashboard data"}
        </div>
      </div>
    );
  }

  // Count stuck deals for badge
  const totalStuck = data.stuckDeals.reduce((s, g) => s + g.stuckCount, 0);

  // Urgent task counts — guard against undefined if API hasn't been redeployed yet
  const overdueCount = (data.overdueTasks || []).length;
  const todayCount = (data.todayTasks || []).length;
  const urgentTotal = overdueCount + todayCount;

  return (
    <div>
      <PageHeader
        title="Sales Dashboard"
        action={
          <div className="flex items-center gap-3">
            <button
              onClick={wipeGhlData}
              disabled={ghlSyncing}
              title="DANGER: Delete all deals, contacts, companies and activities so you can start fresh"
              className="flex items-center gap-2 px-3.5 py-2 rounded-xl border bg-red-50 border-red-200 hover:bg-red-100 transition-colors disabled:opacity-60 disabled:cursor-wait"
            >
              <AlertCircle className="w-4 h-4 text-red-600" />
              <span className="text-sm font-semibold text-red-700">Wipe CRM</span>
            </button>
            <button
              onClick={() => runGhlSync(true)}
              disabled={ghlSyncing}
              title="Run a full import — pulls every GHL opportunity in every pipeline"
              className="flex items-center gap-2 px-3.5 py-2 rounded-xl border bg-amber-50 border-amber-200 hover:bg-amber-100 transition-colors disabled:opacity-60 disabled:cursor-wait"
            >
              <Download className="w-4 h-4 text-amber-600" />
              <span className="text-sm font-semibold text-amber-700">Full Import</span>
            </button>
            <button
              onClick={() => runGhlSync(false)}
              disabled={ghlSyncing}
              title={
                ghlStatus?.lastSyncAt
                  ? `Last sync: ${format(new Date(ghlStatus.lastSyncAt), "d MMM HH:mm")}${ghlStatus.lastSyncOk === false ? " (failed)" : ""}`
                  : "Never synced"
              }
              className={`flex items-center gap-2 px-3.5 py-2 rounded-xl border transition-colors ${
                ghlStatus?.lastSyncOk === false
                  ? "bg-red-50 border-red-200 hover:bg-red-100"
                  : "bg-indigo-50 border-indigo-200 hover:bg-indigo-100"
              } disabled:opacity-60 disabled:cursor-wait`}
            >
              {ghlSyncing ? (
                <RefreshCw className="w-4 h-4 text-indigo-600 animate-spin" />
              ) : (
                <Download className={`w-4 h-4 ${ghlStatus?.lastSyncOk === false ? "text-red-600" : "text-indigo-600"}`} />
              )}
              <span className={`text-sm font-semibold ${ghlStatus?.lastSyncOk === false ? "text-red-700" : "text-indigo-700"}`}>
                {ghlSyncing ? "Syncing..." : "Sync GHL"}
              </span>
              {ghlStatus?.lastSyncAt && !ghlSyncing && (
                <span className="text-[10px] text-slate-500">
                  {formatDistanceToNow(new Date(ghlStatus.lastSyncAt), { addSuffix: true })}
                </span>
              )}
            </button>
            {todayCount > 0 && (
              <div className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-amber-50 border border-amber-200">
                <Clock className="w-4 h-4 text-amber-600" />
                <span className="text-sm font-semibold text-amber-700">Due Today</span>
                <span className="text-xs font-bold text-white bg-amber-500 px-2 py-0.5 rounded-full min-w-[22px] text-center">
                  {todayCount}
                </span>
              </div>
            )}
            {overdueCount > 0 && (
              <div className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-red-50 border border-red-200">
                <AlertCircle className="w-4 h-4 text-red-600" />
                <span className="text-sm font-semibold text-red-700">Overdue</span>
                <span className="text-xs font-bold text-white bg-red-500 px-2 py-0.5 rounded-full min-w-[22px] text-center animate-pulse">
                  {overdueCount}
                </span>
              </div>
            )}
          </div>
        }
        tabs={
          <div className="flex items-center gap-1">
            {TABS.map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center gap-2 px-5 py-2.5 text-sm font-medium border-b-2 transition-colors -mb-px ${
                  activeTab === tab.id
                    ? "border-indigo-600 text-indigo-600"
                    : "border-transparent text-slate-500 hover:text-slate-700 hover:border-slate-300"
                }`}
              >
                {tab.icon}
                {tab.label}
                {tab.id === "stuck" && totalStuck > 0 && (
                  <span className="ml-1 text-xs font-bold text-white bg-red-500 px-1.5 py-0.5 rounded-full min-w-[20px] text-center">
                    {totalStuck}
                  </span>
                )}
              </button>
            ))}
          </div>
        }
      />

      {/* ─── GHL SYNC TOAST ──────────────────────────────────────────────── */}
      {ghlToast && (
        <div className="mx-6 mt-4 max-w-[1400px] xl:mx-auto">
          <div
            className={`rounded-lg px-4 py-3 text-sm font-medium border ${
              ghlToast.tone === "success"
                ? "bg-green-50 border-green-200 text-green-800"
                : "bg-red-50 border-red-200 text-red-800"
            }`}
          >
            {ghlToast.message}
          </div>
        </div>
      )}

      {/* ─── URGENT TASKS BANNER ─────────────────────────────────────────── */}
      {urgentTotal > 0 && (
        <div className="mx-6 mt-4 max-w-[1400px] xl:mx-auto">
          <div
            className={`rounded-xl border-2 overflow-hidden transition-all ${
              overdueCount > 0
                ? "border-red-300 bg-gradient-to-r from-red-50 to-red-100"
                : "border-amber-300 bg-gradient-to-r from-amber-50 to-amber-100"
            }`}
          >
            {/* Banner header — always visible */}
            <button
              onClick={() => setUrgentExpanded(!urgentExpanded)}
              className="w-full flex items-center gap-4 px-5 py-4"
            >
              <div className={`flex-shrink-0 p-2.5 rounded-full ${
                overdueCount > 0
                  ? "bg-red-500 animate-pulse"
                  : "bg-amber-500"
              }`}>
                <Bell className="w-5 h-5 text-white" />
              </div>
              <div className="flex-1 text-left">
                <p className={`text-base font-bold ${
                  overdueCount > 0 ? "text-red-900" : "text-amber-900"
                }`}>
                  {overdueCount > 0 && (
                    <span className="text-red-600">{overdueCount} overdue{todayCount > 0 ? " · " : ""}</span>
                  )}
                  {todayCount > 0 && (
                    <span className={overdueCount > 0 ? "text-amber-700" : "text-amber-800"}>
                      {todayCount} due today
                    </span>
                  )}
                </p>
                <p className={`text-sm mt-0.5 ${
                  overdueCount > 0 ? "text-red-700" : "text-amber-700"
                }`}>
                  {overdueCount > 0
                    ? "You have overdue tasks that need attention now"
                    : "Tasks to complete before end of day"}
                </p>
              </div>
              <div className={`text-3xl font-black ${
                overdueCount > 0 ? "text-red-500" : "text-amber-500"
              }`}>
                {urgentTotal}
              </div>
              <ChevronRight className={`w-5 h-5 transition-transform ${
                urgentExpanded ? "rotate-90" : ""
              } ${overdueCount > 0 ? "text-red-400" : "text-amber-400"}`} />
            </button>

            {/* Expanded task list */}
            {urgentExpanded && (
              <div className="px-5 pb-4 space-y-1.5">
                <div className={`h-px ${overdueCount > 0 ? "bg-red-200" : "bg-amber-200"} mb-3`} />

                {/* Overdue tasks */}
                {(data.overdueTasks || []).map((task) => {
                  const companyId = task.company?.id || task.deal?.companyId;
                  const companyName = task.company?.name || undefined;
                  const daysOverdue = Math.max(1, Math.floor((Date.now() - new Date(task.dueDate).getTime()) / 86400000));

                  return (
                    <div key={task.id} className="flex items-center gap-3 bg-white/70 rounded-lg px-4 py-2.5 border border-red-200">
                      <AlertCircle className="w-4 h-4 text-red-500 flex-shrink-0" />
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-semibold text-slate-900 truncate">{task.subject}</p>
                        <div className="flex items-center gap-2 mt-0.5">
                          {companyId && companyName && (
                            <Link
                              href={`/companies/${companyId}`}
                              className="text-xs text-indigo-600 hover:text-indigo-800 font-medium hover:underline flex items-center gap-1"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <Building2Icon className="w-3 h-3" />
                              {companyName}
                            </Link>
                          )}
                          {task.contact && (
                            <span className="text-xs text-slate-500">
                              {task.contact.firstName} {task.contact.lastName}
                            </span>
                          )}
                        </div>
                      </div>
                      <span className="text-xs font-bold text-red-600 bg-red-100 px-2 py-1 rounded-full flex-shrink-0">
                        {daysOverdue}d overdue
                      </span>
                    </div>
                  );
                })}

                {/* Today tasks */}
                {(data.todayTasks || []).map((task) => {
                  const companyId = task.company?.id || task.deal?.companyId;
                  const companyName = task.company?.name || undefined;
                  const dueTime = format(new Date(task.dueDate), "HH:mm");

                  return (
                    <div key={task.id} className="flex items-center gap-3 bg-white/70 rounded-lg px-4 py-2.5 border border-amber-200">
                      <Clock className="w-4 h-4 text-amber-500 flex-shrink-0" />
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-semibold text-slate-900 truncate">{task.subject}</p>
                        <div className="flex items-center gap-2 mt-0.5">
                          {companyId && companyName && (
                            <Link
                              href={`/companies/${companyId}`}
                              className="text-xs text-indigo-600 hover:text-indigo-800 font-medium hover:underline flex items-center gap-1"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <Building2Icon className="w-3 h-3" />
                              {companyName}
                            </Link>
                          )}
                          {task.contact && (
                            <span className="text-xs text-slate-500">
                              {task.contact.firstName} {task.contact.lastName}
                            </span>
                          )}
                        </div>
                      </div>
                      <span className="text-xs font-bold text-amber-700 bg-amber-100 px-2 py-1 rounded-full flex-shrink-0">
                        Due {dueTime}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      <div className="p-6 max-w-[1400px] mx-auto">
        {activeTab === "sales" && (
          <SalesTab
            data={data}
            period={period}
            setPeriod={setPeriod}
            customFrom={customFrom}
            setCustomFrom={setCustomFrom}
            customTo={customTo}
            setCustomTo={setCustomTo}
          />
        )}
        {activeTab === "marketing" && <MarketingTab data={data} />}
        {activeTab === "stuck" && <StuckDealsTab data={data} />}
      </div>
    </div>
  );
}
