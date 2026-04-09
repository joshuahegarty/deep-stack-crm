"use client";

import { useEffect, useState } from "react";
import PageHeader from "@/components/page-header";
import Badge from "@/components/badge";
import {
  TrendingUp, Users, GitBranch, Clock, ChevronDown, ChevronRight,
  PoundSterling, Target, BarChart3, AlertTriangle,
} from "lucide-react";

// ── Types ──

interface ForecastDeal {
  id: string;
  title: string;
  companyName: string;
  value: number;
  weightedValue: number;
  stageName: string;
  probability: number;
  ownerName: string;
  expectedCloseDate: string | null;
}

interface ForecastMonth {
  month: string;
  monthKey: string;
  totalValue: number;
  weightedValue: number;
  dealCount: number;
  deals: ForecastDeal[];
}

interface RepData {
  id: string;
  name: string;
  dealCount: number;
  totalValue: number;
  weightedValue: number;
  wonCount: number;
  lostCount: number;
  wonValue: number;
}

interface StageConversionData {
  id: string;
  name: string;
  order: number;
  colour: string;
  probability: number;
  entered: number;
  progressed: number;
  currentCount: number;
  progressionRate: number;
}

interface StageVelocity {
  id: string;
  name: string;
  order: number;
  colour: string;
  avgDays: number;
  sampleCount: number;
}

interface ReportData {
  forecast: {
    months: ForecastMonth[];
    noDate: ForecastMonth;
    totalValue: number;
    weightedValue: number;
  };
  pipelineByRep: RepData[];
  stageConversion: StageConversionData[];
  velocity: {
    avgDaysToWin: number;
    avgDaysToLost: number;
    byStage: StageVelocity[];
  };
}

type ReportTab = "forecast" | "reps" | "conversion" | "velocity";

// ══════════════════════════════════════════════════════
// FORECAST TAB
// ══════════════════════════════════════════════════════

function ForecastTab({ data }: { data: ReportData }) {
  const [expanded, setExpanded] = useState<string | null>(null);
  const { forecast } = data;
  const maxWeighted = Math.max(...forecast.months.map((m) => m.weightedValue), 1);

  return (
    <>
      {/* Summary KPIs */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
        <div className="bg-white rounded-lg border border-slate-200 p-5">
          <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">Total Pipeline</p>
          <p className="text-2xl font-bold text-slate-900">
            £{forecast.totalValue.toLocaleString("en-GB", { maximumFractionDigits: 0 })}
          </p>
        </div>
        <div className="bg-white rounded-lg border border-slate-200 p-5">
          <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">Weighted Forecast</p>
          <p className="text-2xl font-bold text-green-600">
            £{forecast.weightedValue.toLocaleString("en-GB", { maximumFractionDigits: 0 })}
          </p>
        </div>
        <div className="bg-white rounded-lg border border-slate-200 p-5">
          <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">Open Deals</p>
          <p className="text-2xl font-bold text-slate-900">
            {forecast.months.reduce((s, m) => s + m.dealCount, 0) + forecast.noDate.dealCount}
          </p>
        </div>
        <div className="bg-white rounded-lg border border-slate-200 p-5">
          <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">Avg Deal Size</p>
          <p className="text-2xl font-bold text-slate-900">
            {(() => {
              const count = forecast.months.reduce((s, m) => s + m.dealCount, 0) + forecast.noDate.dealCount;
              return count > 0 ? `£${Math.round(forecast.totalValue / count).toLocaleString("en-GB")}` : "—";
            })()}
          </p>
        </div>
      </div>

      {/* Forecast by Month */}
      <div className="bg-white rounded-lg border border-slate-200 overflow-hidden mb-6">
        <div className="px-5 py-3 border-b border-slate-200">
          <h2 className="text-sm font-semibold text-slate-900">6-Month Weighted Forecast</h2>
          <p className="text-xs text-slate-500 mt-0.5">Deal value × stage probability = weighted forecast</p>
        </div>

        {forecast.months.map((month) => (
          <div key={month.monthKey} className="border-b border-slate-100 last:border-b-0">
            <button
              onClick={() => setExpanded(expanded === month.monthKey ? null : month.monthKey)}
              className="w-full px-5 py-3 flex items-center gap-4 hover:bg-slate-50 transition-colors"
            >
              {expanded === month.monthKey ? (
                <ChevronDown className="w-4 h-4 text-slate-400 flex-shrink-0" />
              ) : (
                <ChevronRight className="w-4 h-4 text-slate-400 flex-shrink-0" />
              )}
              <span className="w-24 text-sm font-semibold text-slate-900 text-left">{month.month}</span>
              <span className="text-xs text-slate-500 w-16 text-right">{month.dealCount} deals</span>
              <div className="flex-1 h-6 bg-slate-100 rounded-full overflow-hidden mx-3">
                <div
                  className="h-full bg-green-500 rounded-full transition-all duration-300"
                  style={{ width: `${maxWeighted > 0 ? (month.weightedValue / maxWeighted) * 100 : 0}%` }}
                />
              </div>
              <div className="text-right flex-shrink-0 w-44">
                <span className="text-sm font-bold text-green-600">
                  £{month.weightedValue.toLocaleString("en-GB", { maximumFractionDigits: 0 })}
                </span>
                <span className="text-xs text-slate-400 ml-2">
                  of £{month.totalValue.toLocaleString("en-GB", { maximumFractionDigits: 0 })}
                </span>
              </div>
            </button>

            {expanded === month.monthKey && month.deals.length > 0 && (
              <div className="px-5 pb-3">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="text-slate-500">
                      <th className="text-left pb-2 font-medium">Deal</th>
                      <th className="text-left pb-2 font-medium">Business</th>
                      <th className="text-left pb-2 font-medium">Stage</th>
                      <th className="text-center pb-2 font-medium">Prob.</th>
                      <th className="text-right pb-2 font-medium">Value</th>
                      <th className="text-right pb-2 font-medium">Weighted</th>
                      <th className="text-left pb-2 font-medium">Owner</th>
                    </tr>
                  </thead>
                  <tbody>
                    {month.deals.sort((a, b) => b.weightedValue - a.weightedValue).map((d) => (
                      <tr key={d.id} className="border-t border-slate-100">
                        <td className="py-2 pr-2 font-medium text-slate-900 max-w-[160px] truncate">{d.title}</td>
                        <td className="py-2 pr-2 text-slate-600 max-w-[120px] truncate">{d.companyName}</td>
                        <td className="py-2 pr-2 text-slate-600">{d.stageName}</td>
                        <td className="py-2 text-center">
                          <span className={`font-semibold ${d.probability >= 70 ? "text-green-600" : d.probability >= 40 ? "text-amber-600" : "text-red-600"}`}>
                            {d.probability}%
                          </span>
                        </td>
                        <td className="py-2 text-right text-slate-700">£{d.value.toLocaleString("en-GB", { maximumFractionDigits: 0 })}</td>
                        <td className="py-2 text-right font-semibold text-green-600">£{d.weightedValue.toLocaleString("en-GB", { maximumFractionDigits: 0 })}</td>
                        <td className="py-2 pl-2 text-slate-600">{d.ownerName}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        ))}

        {/* No close date bucket */}
        {forecast.noDate.dealCount > 0 && (
          <div className="border-t border-slate-200">
            <button
              onClick={() => setExpanded(expanded === "none" ? null : "none")}
              className="w-full px-5 py-3 flex items-center gap-4 hover:bg-amber-50 transition-colors bg-amber-50/50"
            >
              {expanded === "none" ? (
                <ChevronDown className="w-4 h-4 text-amber-500 flex-shrink-0" />
              ) : (
                <ChevronRight className="w-4 h-4 text-amber-500 flex-shrink-0" />
              )}
              <span className="w-24 text-sm font-semibold text-amber-700 text-left flex items-center gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5" />
                No Date
              </span>
              <span className="text-xs text-amber-600 w-16 text-right">{forecast.noDate.dealCount} deals</span>
              <div className="flex-1" />
              <div className="text-right flex-shrink-0 w-44">
                <span className="text-sm font-bold text-amber-600">
                  £{forecast.noDate.weightedValue.toLocaleString("en-GB", { maximumFractionDigits: 0 })}
                </span>
                <span className="text-xs text-amber-500 ml-2">
                  of £{forecast.noDate.totalValue.toLocaleString("en-GB", { maximumFractionDigits: 0 })}
                </span>
              </div>
            </button>

            {expanded === "none" && (
              <div className="px-5 pb-3">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="text-slate-500">
                      <th className="text-left pb-2 font-medium">Deal</th>
                      <th className="text-left pb-2 font-medium">Business</th>
                      <th className="text-left pb-2 font-medium">Stage</th>
                      <th className="text-center pb-2 font-medium">Prob.</th>
                      <th className="text-right pb-2 font-medium">Value</th>
                      <th className="text-right pb-2 font-medium">Weighted</th>
                      <th className="text-left pb-2 font-medium">Owner</th>
                    </tr>
                  </thead>
                  <tbody>
                    {forecast.noDate.deals.sort((a, b) => b.weightedValue - a.weightedValue).map((d) => (
                      <tr key={d.id} className="border-t border-slate-100">
                        <td className="py-2 pr-2 font-medium text-slate-900 max-w-[160px] truncate">{d.title}</td>
                        <td className="py-2 pr-2 text-slate-600 max-w-[120px] truncate">{d.companyName}</td>
                        <td className="py-2 pr-2 text-slate-600">{d.stageName}</td>
                        <td className="py-2 text-center">
                          <span className={`font-semibold ${d.probability >= 70 ? "text-green-600" : d.probability >= 40 ? "text-amber-600" : "text-red-600"}`}>
                            {d.probability}%
                          </span>
                        </td>
                        <td className="py-2 text-right text-slate-700">£{d.value.toLocaleString("en-GB", { maximumFractionDigits: 0 })}</td>
                        <td className="py-2 text-right font-semibold text-green-600">£{d.weightedValue.toLocaleString("en-GB", { maximumFractionDigits: 0 })}</td>
                        <td className="py-2 pl-2 text-slate-600">{d.ownerName}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </div>
    </>
  );
}

// ══════════════════════════════════════════════════════
// PIPELINE BY REP TAB
// ══════════════════════════════════════════════════════

function RepTab({ data }: { data: ReportData }) {
  const maxValue = Math.max(...data.pipelineByRep.map((r) => r.totalValue), 1);

  return (
    <div className="bg-white rounded-lg border border-slate-200 overflow-hidden">
      <div className="px-5 py-3 border-b border-slate-200">
        <h2 className="text-sm font-semibold text-slate-900">Pipeline by Rep</h2>
      </div>

      {/* Header */}
      <div className="grid grid-cols-[1fr_80px_100px_100px_100px_80px_80px] gap-2 px-5 py-2 bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-500 uppercase tracking-wider">
        <div>Rep</div>
        <div className="text-center">Deals</div>
        <div className="text-right">Total Value</div>
        <div className="text-right">Weighted</div>
        <div className="text-right">Won Value</div>
        <div className="text-center">Won</div>
        <div className="text-center">Lost</div>
      </div>

      {data.pipelineByRep.map((rep) => {
        const winRate = rep.wonCount + rep.lostCount > 0
          ? Math.round((rep.wonCount / (rep.wonCount + rep.lostCount)) * 100)
          : null;

        return (
          <div
            key={rep.id}
            className="grid grid-cols-[1fr_80px_100px_100px_100px_80px_80px] gap-2 px-5 py-3 border-b border-slate-100 last:border-b-0 items-center hover:bg-slate-50"
          >
            <div>
              <p className="text-sm font-semibold text-slate-900">{rep.name}</p>
              {winRate !== null && (
                <div className="flex items-center gap-2 mt-1">
                  <div className="h-1.5 w-16 bg-slate-200 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full ${winRate >= 50 ? "bg-green-500" : "bg-red-500"}`}
                      style={{ width: `${winRate}%` }}
                    />
                  </div>
                  <span className={`text-[10px] font-medium ${winRate >= 50 ? "text-green-600" : "text-red-600"}`}>
                    {winRate}% win
                  </span>
                </div>
              )}
            </div>
            <div className="text-center text-sm text-slate-700">{rep.dealCount}</div>
            <div className="text-right text-sm font-semibold text-slate-900">
              £{rep.totalValue.toLocaleString("en-GB", { maximumFractionDigits: 0 })}
            </div>
            <div className="text-right text-sm font-semibold text-green-600">
              £{rep.weightedValue.toLocaleString("en-GB", { maximumFractionDigits: 0 })}
            </div>
            <div className="text-right text-sm text-slate-700">
              £{rep.wonValue.toLocaleString("en-GB", { maximumFractionDigits: 0 })}
            </div>
            <div className="text-center">
              <span className="text-sm font-semibold text-green-600">{rep.wonCount}</span>
            </div>
            <div className="text-center">
              <span className="text-sm font-semibold text-red-600">{rep.lostCount}</span>
            </div>
          </div>
        );
      })}

      {data.pipelineByRep.length === 0 && (
        <p className="text-slate-500 text-center py-8 text-sm">No deal data yet</p>
      )}
    </div>
  );
}

// ══════════════════════════════════════════════════════
// STAGE CONVERSION TAB
// ══════════════════════════════════════════════════════

function ConversionTab({ data }: { data: ReportData }) {
  return (
    <div className="bg-white rounded-lg border border-slate-200 overflow-hidden">
      <div className="px-5 py-3 border-b border-slate-200">
        <h2 className="text-sm font-semibold text-slate-900">Stage Conversion Rates</h2>
        <p className="text-xs text-slate-500 mt-0.5">How many deals progress from each stage to the next</p>
      </div>

      {data.stageConversion.map((stage, idx) => {
        const rateColour = stage.progressionRate >= 70 ? "text-green-600" : stage.progressionRate >= 40 ? "text-amber-600" : "text-red-600";
        const barColour = stage.progressionRate >= 70 ? "bg-green-500" : stage.progressionRate >= 40 ? "bg-amber-500" : "bg-red-500";

        return (
          <div key={stage.id} className="px-5 py-3 border-b border-slate-100 last:border-b-0 flex items-center gap-4 hover:bg-slate-50">
            <div className="w-6 h-6 rounded-full flex-shrink-0" style={{ backgroundColor: stage.colour }} />
            <div className="w-40 flex-shrink-0">
              <p className="text-sm font-medium text-slate-900">{stage.name}</p>
              <p className="text-xs text-slate-500">{stage.currentCount} deals currently</p>
            </div>
            <div className="flex-1">
              <div className="h-5 bg-slate-100 rounded-full overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-500 ${barColour}`}
                  style={{ width: `${Math.max(stage.progressionRate, 2)}%` }}
                />
              </div>
            </div>
            <div className="w-20 text-right flex-shrink-0">
              <span className={`text-lg font-bold ${rateColour}`}>{stage.progressionRate}%</span>
            </div>
            <div className="w-28 text-right flex-shrink-0 text-xs text-slate-500">
              {stage.progressed} of {stage.entered} moved on
            </div>
          </div>
        );
      })}
    </div>
  );
}

// ══════════════════════════════════════════════════════
// DEAL VELOCITY TAB
// ══════════════════════════════════════════════════════

function VelocityTab({ data }: { data: ReportData }) {
  const { velocity } = data;
  const maxDays = Math.max(...velocity.byStage.map((s) => s.avgDays), 1);

  const getDaysColour = (days: number): string => {
    if (days <= 3) return "text-green-600";
    if (days <= 7) return "text-amber-600";
    return "text-red-600";
  };

  const getDaysBarColour = (days: number): string => {
    if (days <= 3) return "bg-green-500";
    if (days <= 7) return "bg-amber-500";
    return "bg-red-500";
  };

  return (
    <>
      {/* Summary KPIs */}
      <div className="grid grid-cols-2 gap-4 mb-6">
        <div className="bg-white rounded-lg border border-green-200 p-5">
          <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">Avg Days to Win</p>
          <p className="text-3xl font-bold text-green-600">
            {velocity.avgDaysToWin > 0 ? `${velocity.avgDaysToWin} days` : "—"}
          </p>
        </div>
        <div className="bg-white rounded-lg border border-red-200 p-5">
          <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">Avg Days to Lost</p>
          <p className="text-3xl font-bold text-red-600">
            {velocity.avgDaysToLost > 0 ? `${velocity.avgDaysToLost} days` : "—"}
          </p>
        </div>
      </div>

      {/* Time per stage */}
      <div className="bg-white rounded-lg border border-slate-200 overflow-hidden">
        <div className="px-5 py-3 border-b border-slate-200">
          <h2 className="text-sm font-semibold text-slate-900">Average Time in Each Stage</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            <span className="text-green-600 font-medium">Green: ≤3 days</span>
            <span className="text-slate-300 mx-2">·</span>
            <span className="text-amber-600 font-medium">Amber: 4-7 days</span>
            <span className="text-slate-300 mx-2">·</span>
            <span className="text-red-600 font-medium">Red: 7+ days</span>
          </p>
        </div>

        {velocity.byStage.map((stage) => (
          <div key={stage.id} className="px-5 py-3 border-b border-slate-100 last:border-b-0 flex items-center gap-4 hover:bg-slate-50">
            <div className="w-6 h-6 rounded-full flex-shrink-0" style={{ backgroundColor: stage.colour }} />
            <div className="w-40 flex-shrink-0">
              <p className="text-sm font-medium text-slate-900">{stage.name}</p>
              {stage.sampleCount > 0 && (
                <p className="text-xs text-slate-500">{stage.sampleCount} transitions</p>
              )}
            </div>
            <div className="flex-1">
              <div className="h-5 bg-slate-100 rounded-full overflow-hidden">
                {stage.avgDays > 0 && (
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${getDaysBarColour(stage.avgDays)}`}
                    style={{ width: `${Math.min((stage.avgDays / maxDays) * 100, 100)}%` }}
                  />
                )}
              </div>
            </div>
            <div className="w-24 text-right flex-shrink-0">
              {stage.avgDays > 0 ? (
                <span className={`text-lg font-bold ${getDaysColour(stage.avgDays)}`}>
                  {stage.avgDays} days
                </span>
              ) : (
                <span className="text-sm text-slate-400">No data</span>
              )}
            </div>
          </div>
        ))}
      </div>
    </>
  );
}

// ══════════════════════════════════════════════════════
// REPORTS PAGE (Main)
// ══════════════════════════════════════════════════════

export default function ReportsPage() {
  const [data, setData] = useState<ReportData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<ReportTab>("forecast");

  useEffect(() => {
    const fetchReports = async () => {
      try {
        const res = await fetch("/api/reports");
        if (!res.ok) throw new Error("Failed to fetch reports");
        const json = await res.json();
        setData(json);
      } catch (err) {
        setError(err instanceof Error ? err.message : "An error occurred");
      } finally {
        setLoading(false);
      }
    };
    fetchReports();
  }, []);

  const tabs: { id: ReportTab; label: string; icon: React.ReactNode }[] = [
    { id: "forecast", label: "Weighted Forecast", icon: <TrendingUp className="w-4 h-4" /> },
    { id: "reps", label: "Pipeline by Rep", icon: <Users className="w-4 h-4" /> },
    { id: "conversion", label: "Stage Conversion", icon: <GitBranch className="w-4 h-4" /> },
    { id: "velocity", label: "Deal Velocity", icon: <Clock className="w-4 h-4" /> },
  ];

  if (loading) {
    return (
      <div>
        <PageHeader title="Reports" />
        <div className="p-8 space-y-4">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="h-24 bg-slate-200 rounded-lg animate-pulse" />
          ))}
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div>
        <PageHeader title="Reports" />
        <div className="p-8">
          <div className="bg-red-50 border border-red-200 rounded-lg p-4 text-red-800">{error || "Failed to load"}</div>
        </div>
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        title="Reports"
        tabs={
          <div className="flex gap-1">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg transition-colors ${
                  activeTab === tab.id
                    ? "bg-indigo-50 text-indigo-700"
                    : "text-slate-600 hover:text-slate-900 hover:bg-slate-50"
                }`}
              >
                {tab.icon}
                {tab.label}
              </button>
            ))}
          </div>
        }
      />

      <div className="p-8">
        {activeTab === "forecast" && <ForecastTab data={data} />}
        {activeTab === "reps" && <RepTab data={data} />}
        {activeTab === "conversion" && <ConversionTab data={data} />}
        {activeTab === "velocity" && <VelocityTab data={data} />}
      </div>
    </div>
  );
}
