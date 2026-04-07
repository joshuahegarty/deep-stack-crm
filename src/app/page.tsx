"use client";

import { useEffect, useState } from "react";
import PageHeader from "@/components/page-header";
import StatCard from "@/components/stat-card";
import Badge from "@/components/badge";
import {
  Users,
  Building2,
  TrendingUp,
  PoundSterling,
  Activity,
  CheckCircle,
} from "lucide-react";
import { format, formatDistanceToNow } from "date-fns";

interface DashboardData {
  totalContacts: number;
  totalCompanies: number;
  totalDeals: number;
  totalDealValue: string;
  dealsByStage: Array<{ stageId: string; stageName: string; count: number }>;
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

export default function Dashboard() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchDashboard = async () => {
      try {
        const res = await fetch("/api/dashboard");
        if (!res.ok) throw new Error("Failed to fetch dashboard data");
        const json = await res.json();
        setData(json);
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "An error occurred"
        );
      } finally {
        setLoading(false);
      }
    };

    fetchDashboard();
  }, []);

  const getActivityTypeColor = (
    type: string
  ): "success" | "warning" | "error" | "info" | "neutral" => {
    const colors: Record<
      string,
      "success" | "warning" | "error" | "info" | "neutral"
    > = {
      CALL: "info",
      EMAIL: "info",
      MEETING: "warning",
      TASK: "neutral",
      NOTE: "neutral",
      FOLLOW_UP: "warning",
    };
    return colors[type] || "neutral";
  };

  const getActivityTypeIcon = (type: string) => {
    const icons: Record<string, string> = {
      CALL: "📞",
      EMAIL: "📧",
      MEETING: "📅",
      TASK: "✓",
      NOTE: "📝",
      FOLLOW_UP: "➡️",
    };
    return icons[type] || "•";
  };

  if (loading) {
    return (
      <div className="p-8">
        <div className="space-y-6">
          <div className="h-12 bg-slate-200 rounded animate-pulse" />
          <div className="grid grid-cols-4 gap-6">
            {[...Array(4)].map((_, i) => (
              <div
                key={i}
                className="h-32 bg-slate-200 rounded animate-pulse"
              />
            ))}
          </div>
        </div>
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

  const dealValue = parseFloat(data.totalDealValue);

  return (
    <div>
      <PageHeader title="Dashboard" />

      <div className="p-8">
        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          <StatCard
            icon={<Users className="w-8 h-8" />}
            label="Total Contacts"
            value={data.totalContacts}
          />
          <StatCard
            icon={<Building2 className="w-8 h-8" />}
            label="Total Companies"
            value={data.totalCompanies}
          />
          <StatCard
            icon={<TrendingUp className="w-8 h-8" />}
            label="Active Deals"
            value={data.totalDeals}
          />
          <StatCard
            icon={<PoundSterling className="w-8 h-8" />}
            label="Pipeline Value"
            value={`£${dealValue.toLocaleString("en-GB", {
              minimumFractionDigits: 0,
              maximumFractionDigits: 0,
            })}`}
          />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Deals by Stage */}
          <div className="lg:col-span-1 bg-white rounded-lg border border-slate-200 p-6">
            <h2 className="text-lg font-semibold text-slate-900 mb-4">
              Deals by Stage
            </h2>
            <div className="space-y-3">
              {data.dealsByStage.length > 0 ? (
                data.dealsByStage.map((stage) => (
                  <div key={stage.stageId} className="flex items-center justify-between">
                    <span className="text-sm text-slate-600">
                      {stage.stageName}
                    </span>
                    <span className="text-lg font-semibold text-slate-900">
                      {stage.count}
                    </span>
                  </div>
                ))
              ) : (
                <p className="text-sm text-slate-500">No deals yet</p>
              )}
            </div>
          </div>

          {/* Upcoming Activities */}
          <div className="lg:col-span-1 bg-white rounded-lg border border-slate-200 p-6">
            <h2 className="text-lg font-semibold text-slate-900 mb-4">
              Upcoming Tasks
            </h2>
            <div className="space-y-3">
              {data.upcomingActivities.length > 0 ? (
                data.upcomingActivities.slice(0, 5).map((activity) => (
                  <div
                    key={activity.id}
                    className="flex items-start gap-3 pb-3 border-b border-slate-100 last:border-b-0"
                  >
                    <CheckCircle className="w-4 h-4 text-amber-500 mt-1 flex-shrink-0" />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-slate-900 truncate">
                        {activity.subject}
                      </p>
                      <p className="text-xs text-slate-500">
                        {formatDistanceToNow(new Date(activity.dueDate), {
                          addSuffix: true,
                        })}
                      </p>
                    </div>
                  </div>
                ))
              ) : (
                <p className="text-sm text-slate-500">No upcoming tasks</p>
              )}
            </div>
          </div>

          {/* Recent Activity */}
          <div className="lg:col-span-1 bg-white rounded-lg border border-slate-200 p-6">
            <h2 className="text-lg font-semibold text-slate-900 mb-4">
              Recent Activity
            </h2>
            <div className="space-y-3">
              {data.recentActivities.length > 0 ? (
                data.recentActivities.slice(0, 5).map((activity) => (
                  <div
                    key={activity.id}
                    className="flex items-start gap-3 pb-3 border-b border-slate-100 last:border-b-0"
                  >
                    <span className="text-lg flex-shrink-0">
                      {getActivityTypeIcon(activity.type)}
                    </span>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-slate-900 truncate">
                        {activity.subject}
                      </p>
                      <p className="text-xs text-slate-500">
                        {activity.contact
                          ? `${activity.contact.firstName} ${activity.contact.lastName}`
                          : activity.company?.name || "General"}
                      </p>
                    </div>
                  </div>
                ))
              ) : (
                <p className="text-sm text-slate-500">No recent activities</p>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
