"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import PageHeader from "@/components/page-header";
import Badge from "@/components/badge";
import DataTable, { Column } from "@/components/data-table";
import { Plus } from "lucide-react";
import { format, isPast } from "date-fns";

interface Activity {
  id: string;
  type: "CALL" | "EMAIL" | "MEETING" | "TASK" | "NOTE" | "FOLLOW_UP";
  subject: string;
  dueDate?: string;
  completedAt?: string;
  owner: { name: string };
  contact?: { firstName: string; lastName: string } | null;
  company?: { name: string } | null;
}

export default function ActivitiesPage() {
  const router = useRouter();
  const [activities, setActivities] = useState<Activity[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterType, setFilterType] = useState<string>("");

  useEffect(() => {
    const fetchActivities = async () => {
      try {
        const res = await fetch("/api/activities");
        if (!res.ok) throw new Error("Failed to fetch activities");
        const data = await res.json();
        setActivities(data);
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };

    fetchActivities();
  }, []);

  const getTypeVariant = (
    type: Activity["type"]
  ): "success" | "warning" | "error" | "info" | "neutral" => {
    const variants: Record<Activity["type"], "success" | "warning" | "error" | "info" | "neutral"> = {
      CALL: "info",
      EMAIL: "info",
      MEETING: "warning",
      TASK: "neutral",
      NOTE: "neutral",
      FOLLOW_UP: "warning",
    };
    return variants[type];
  };

  const getTypeIcon = (type: Activity["type"]): string => {
    const icons: Record<Activity["type"], string> = {
      CALL: "📞",
      EMAIL: "📧",
      MEETING: "📅",
      TASK: "✓",
      NOTE: "📝",
      FOLLOW_UP: "➡️",
    };
    return icons[type];
  };

  const filteredActivities = filterType
    ? activities.filter((a) => a.type === filterType)
    : activities;

  const columns: Column<Activity>[] = [
    {
      header: "Type",
      accessor: "type",
      render: (type) => (
        <div className="flex items-center gap-2">
          <span className="text-lg">{getTypeIcon(type as Activity["type"])}</span>
          <Badge variant={getTypeVariant(type as Activity["type"])}>
            {String(type)}
          </Badge>
        </div>
      ),
    },
    {
      header: "Subject",
      accessor: "subject",
    },
    {
      header: "Related To",
      accessor: "contact" as never,
      render: (_, row) =>
        row.contact
          ? `${row.contact.firstName} ${row.contact.lastName}`
          : row.company?.name || "-",
    },
    {
      header: "Due Date",
      accessor: "dueDate",
      render: (dueDate, row) => {
        if (!dueDate) return "-";
        const date = new Date(String(dueDate));
        const isOverdue = isPast(date) && !row.completedAt;
        return (
          <span
            className={
              isOverdue ? "text-red-600 font-medium" : "text-slate-600"
            }
          >
            {format(date, "dd MMM yyyy")}
            {isOverdue && " (Overdue)"}
          </span>
        );
      },
    },
    {
      header: "Status",
      accessor: "completedAt",
      render: (completedAt) =>
        completedAt ? (
          <Badge variant="success">Completed</Badge>
        ) : (
          <Badge variant="warning">Pending</Badge>
        ),
    },
  ];

  return (
    <div>
      <PageHeader
        title="Activities"
        action={
          <button
            onClick={() => router.push("/activities/new")}
            className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors font-medium"
          >
            <Plus className="w-4 h-4" />
            Log Activity
          </button>
        }
      />

      <div className="p-8">
        {/* Filters */}
        <div className="mb-6">
          <label className="block text-sm font-medium text-slate-700 mb-2">
            Filter by Type
          </label>
          <select
            value={filterType}
            onChange={(e) => setFilterType(e.target.value)}
            className="px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-600"
          >
            <option value="">All Types</option>
            <option value="CALL">Call</option>
            <option value="EMAIL">Email</option>
            <option value="MEETING">Meeting</option>
            <option value="TASK">Task</option>
            <option value="NOTE">Note</option>
            <option value="FOLLOW_UP">Follow Up</option>
          </select>
        </div>

        {/* Table */}
        <DataTable<Activity>
          columns={columns}
          data={filteredActivities}
          loading={loading}
          onRowClick={(activity) => router.push(`/activities/${activity.id}`)}
        />
      </div>
    </div>
  );
}
