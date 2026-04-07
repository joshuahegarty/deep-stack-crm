"use client";

import { useEffect, useState, useRef } from "react";
import PageHeader from "@/components/page-header";
import {
  Target, PoundSterling, TrendingUp, Trophy, BarChart3,
  ShieldCheck, CheckCircle, AlertTriangle, XCircle,
  Activity, ChevronRight
} from "lucide-react";
import { formatDistanceToNow } from "date-fns";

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

interface DashboardData {
  totalOpportunities: number;
  pipelineCount: number;
  onboardingCount: number;
  pipelineMargin: number;
  onboardingMargin: number;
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
  }>;
}

// ── KPI Card component ──

function KpiCard({
  label,
  value,
  sub,
  icon,
  borderColour,
  children,
}: {
  label: string;
  value: string;
  sub: string;
  icon: React.ReactNode;
  borderColour?: string;
  children?: React.ReactNode;
}) {
  const [showTooltip, setShowTooltip] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  return (
    <div
      ref={ref}
      className="relative bg-white rounded-lg border border-slate-200 p-5 shadow-sm hover:shadow-md transition-shadow cursor-default"
      style={borderColour ? { borderColor: borderColour } : undefined}
      onMouseEnter={() => setShowTooltip(true)}
      onMouseLeave={() => setShowTooltip(false)}
    >
      <div className="flex items-start justify-between">
        <div>
          <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">
            {label}
          </p>
          <p className="text-2xl font-bold text-slate-900">{value}</p>
          <p className="text-xs text-slate-500 mt-1">{sub}</p>
        </div>
        <div className="text-slate-300">{icon}</div>
      </div>
      {showTooltip && children && (
        <div className="absolute left-0 top-full z-50 mt-1 bg-slate-900 text-white rounded-xl shadow-2xl p-4 min-w-[280px] max-w-[380px] max-h-[300px] overflow-y-auto text-xs">
          {children}
        </div>
      )}
    </div>
  );
}

// ── Funnel Bar component ──

function FunnelBar({
  stage,
  maxCount,
  colourIndex,
}: {
  stage: FunnelStage;
  maxCount: number;
  colourIndex: number;
}) {
  const [showTooltip, setShowTooltip] = useState(false);
  const pct = maxCount > 0 ? (stage.count / maxCount) * 100 : 0;
  const colour = RAINBOW[colourIndex % RAINBOW.length];

  return (
    <div
      className="relative flex items-center gap-4 group"
      onMouseEnter={() => setShowTooltip(true)}
      onMouseLeave={() => setShowTooltip(false)}
    >
      {/* Stage name */}
      <div className="w-48 flex-shrink-0 text-right">
        <span className="text-sm font-medium text-slate-700">{stage.name}</span>
      </div>

      {/* Bar track */}
      <div className="flex-1 h-9 bg-slate-100 rounded-lg overflow-hidden relative">
        <div
          className="h-full rounded-lg flex items-center px-3 transition-all duration-300 min-w-[32px]"
          style={{ width: `${Math.max(pct, 4)}%`, backgroundColor: colour }}
        >
          <span className="text-white text-sm font-bold drop-shadow-sm">
            {stage.count}
          </span>
        </div>
      </div>

      {/* Stats */}
      <div className="w-36 flex-shrink-0 text-sm">
        <span className="font-semibold text-slate-900">
          £{stage.totalValue.toLocaleString("en-GB", { maximumFractionDigits: 0 })}
        </span>
        <span className="text-slate-400 ml-1.5">
          · {stage.count} {stage.count === 1 ? "deal" : "deals"}
        </span>
      </div>

      {/* Hover tooltip */}
      {showTooltip && (
        <div className="absolute left-48 top-full z-50 mt-1 ml-4 bg-slate-900 text-white rounded-xl shadow-2xl p-4 min-w-[340px] max-h-[300px] overflow-y-auto text-xs">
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
                      {d.value > 0
                        ? `£${d.value.toLocaleString("en-GB", { maximumFractionDigits: 0 })}`
                        : "—"}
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

// ── Main Dashboard ──

export default function Dashboard() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/dashboard")
      .then((res) => {
        if (!res.ok) throw new Error("Failed to fetch dashboard data");
        return res.json();
      })
      .then(setData)
      .catch((err) =>
        setError(err instanceof Error ? err.message : "An error occurred")
      )
      .finally(() => setLoading(false));
  }, []);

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

  const maxCount = Math.max(...data.funnelStages.map((s) => s.count), 1);

  // Data completeness RAG colour
  const compPct = data.dataCompleteness.percentage;
  const compColour =
    compPct >= 90 ? "#22c55e" : compPct >= 70 ? "#f59e0b" : "#ef4444";

  // Build deal lists for tooltips
  const allFunnelDeals = data.funnelStages.flatMap((s) => s.deals);

  return (
    <div>
      <PageHeader title="Sales Dashboard" />

      <div className="p-8 max-w-[1400px] mx-auto">
        {/* ── KPI Row ── */}
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4 mb-8">
          {/* Total Opportunities */}
          <KpiCard
            label="Total Opportunities"
            value={data.totalOpportunities.toLocaleString()}
            sub={`${data.pipelineCount} pipeline · ${data.onboardingCount} onboarding`}
            icon={<Target className="w-6 h-6" />}
          >
            <h4 className="font-semibold text-indigo-400 mb-2">All Open Opportunities</h4>
            <p className="text-slate-300">{data.pipelineCount} in pipeline, {data.onboardingCount} in onboarding</p>
          </KpiCard>

          {/* Pipeline Margin */}
          <KpiCard
            label="Pipeline Margin"
            value={`£${data.pipelineMargin.toLocaleString("en-GB", { maximumFractionDigits: 0 })}`}
            sub={`${data.pipelineCount} active leads`}
            icon={<PoundSterling className="w-6 h-6" />}
          />

          {/* Onboarding Margin */}
          <KpiCard
            label="Onboarding Margin"
            value={`£${data.onboardingMargin.toLocaleString("en-GB", { maximumFractionDigits: 0 })}`}
            sub={`${data.onboardingCount} moved to onboarding`}
            icon={<TrendingUp className="w-6 h-6" />}
          />

          {/* Win Rate */}
          <KpiCard
            label="Win Rate"
            value={`${data.winRate.toFixed(1)}%`}
            sub={`${data.wonCount} won vs ${data.lostCount} lost`}
            icon={<Trophy className="w-6 h-6" />}
          >
            <h4 className="font-semibold text-indigo-400 mb-2">Win vs Lost</h4>
            <div className="flex gap-4 mt-2">
              <div className="flex items-center gap-1.5">
                <div className="w-3 h-3 rounded-full bg-green-500" />
                <span>Won: {data.wonCount}</span>
              </div>
              <div className="flex items-center gap-1.5">
                <div className="w-3 h-3 rounded-full bg-red-500" />
                <span>Lost: {data.lostCount}</span>
              </div>
            </div>
            {(data.wonCount > 0 || data.lostCount > 0) && (
              <div className="mt-3 h-3 rounded-full bg-red-500 overflow-hidden flex">
                <div
                  className="h-full bg-green-500 transition-all"
                  style={{
                    width: `${data.wonCount + data.lostCount > 0 ? (data.wonCount / (data.wonCount + data.lostCount)) * 100 : 0}%`,
                  }}
                />
              </div>
            )}
          </KpiCard>

          {/* Avg Deal Margin */}
          <KpiCard
            label="Avg Deal Margin"
            value={`£${data.avgDealMargin.toLocaleString("en-GB", { maximumFractionDigits: 0 })}`}
            sub={`from ${data.onboardingCount} onboarded`}
            icon={<BarChart3 className="w-6 h-6" />}
          />

          {/* Data Completeness */}
          <KpiCard
            label="Data Completeness"
            value={`${compPct}%`}
            sub={`${data.dataCompleteness.complete} of ${data.dataCompleteness.total} fully complete`}
            icon={<ShieldCheck className="w-6 h-6" />}
            borderColour={compColour}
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
                const fieldPct =
                  data.dataCompleteness.total > 0
                    ? Math.round((present / data.dataCompleteness.total) * 100)
                    : 0;
                const fieldColour =
                  fieldPct >= 90
                    ? "#22c55e"
                    : fieldPct >= 70
                    ? "#f59e0b"
                    : "#ef4444";

                return (
                  <div key={field.key} className="flex items-center gap-2">
                    {missing === 0 ? (
                      <CheckCircle className="w-3.5 h-3.5 text-green-400 flex-shrink-0" />
                    ) : missing <= 2 ? (
                      <AlertTriangle className="w-3.5 h-3.5 text-amber-400 flex-shrink-0" />
                    ) : (
                      <XCircle className="w-3.5 h-3.5 text-red-400 flex-shrink-0" />
                    )}
                    <span className="flex-1">{field.label}</span>
                    <span style={{ color: fieldColour }} className="font-semibold">
                      {fieldPct}%
                    </span>
                    {missing > 0 && (
                      <span className="text-slate-500">({missing} missing)</span>
                    )}
                  </div>
                );
              })}
            </div>
          </KpiCard>
        </div>

        {/* ── Pipeline Funnel ── */}
        <div className="bg-white rounded-xl border border-slate-200 mb-8 overflow-hidden">
          <div className="px-6 py-5 border-b border-slate-200">
            <h2 className="text-base font-semibold text-slate-900">
              Pipeline Funnel
            </h2>
          </div>
          <div className="p-6 space-y-3">
            {data.funnelStages.map((stage, i) => (
              <FunnelBar
                key={stage.id}
                stage={stage}
                maxCount={maxCount}
                colourIndex={i}
              />
            ))}
          </div>
        </div>

        {/* ── Bottom row: Activities ── */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Upcoming Tasks */}
          <div className="bg-white rounded-xl border border-slate-200 p-6">
            <h2 className="text-base font-semibold text-slate-900 mb-4">
              Upcoming Tasks
            </h2>
            <div className="space-y-3">
              {data.upcomingActivities.length > 0 ? (
                data.upcomingActivities.slice(0, 5).map((a) => (
                  <div
                    key={a.id}
                    className="flex items-center gap-3 pb-3 border-b border-slate-100 last:border-b-0"
                  >
                    <ChevronRight className="w-4 h-4 text-amber-500 flex-shrink-0" />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-slate-900 truncate">
                        {a.subject}
                      </p>
                      <p className="text-xs text-slate-500">
                        {formatDistanceToNow(new Date(a.dueDate), { addSuffix: true })}
                      </p>
                    </div>
                  </div>
                ))
              ) : (
                <p className="text-sm text-slate-500 text-center py-4">
                  No upcoming tasks
                </p>
              )}
            </div>
          </div>

          {/* Recent Activity */}
          <div className="bg-white rounded-xl border border-slate-200 p-6">
            <h2 className="text-base font-semibold text-slate-900 mb-4">
              Recent Activity
            </h2>
            <div className="space-y-3">
              {data.recentActivities.length > 0 ? (
                data.recentActivities.slice(0, 5).map((a) => (
                  <div
                    key={a.id}
                    className="flex items-center gap-3 pb-3 border-b border-slate-100 last:border-b-0"
                  >
                    <Activity className="w-4 h-4 text-indigo-500 flex-shrink-0" />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-slate-900 truncate">
                        {a.subject}
                      </p>
                      <p className="text-xs text-slate-500">
                        {a.contact
                          ? `${a.contact.firstName} ${a.contact.lastName}`
                          : a.company?.name || "General"}
                      </p>
                    </div>
                  </div>
                ))
              ) : (
                <p className="text-sm text-slate-500 text-center py-4">
                  No recent activities
                </p>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
