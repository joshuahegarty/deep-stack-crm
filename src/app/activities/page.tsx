"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import PageHeader from "@/components/page-header";
import {
  Plus,
  ChevronLeft,
  ChevronRight,
  Phone,
  Mail,
  Calendar as CalendarIcon,
  CheckSquare,
  StickyNote,
  ArrowRight,
  Loader2,
} from "lucide-react";
import {
  format,
  startOfMonth,
  endOfMonth,
  startOfWeek,
  endOfWeek,
  eachDayOfInterval,
  addMonths,
  subMonths,
  addWeeks,
  subWeeks,
  addDays,
  subDays,
  isSameMonth,
  isSameDay,
  isToday,
  isPast,
} from "date-fns";

// ── Types ──────────────────────────────────────────────────────────────

type ActivityType = "CALL" | "EMAIL" | "MEETING" | "TASK" | "NOTE" | "FOLLOW_UP";

interface Activity {
  id: string;
  type: ActivityType;
  subject: string;
  description?: string;
  dueDate?: string;
  completedAt?: string;
  createdAt: string;
  owner: { id: string; name: string };
  contact?: { firstName: string; lastName: string } | null;
  company?: { name: string } | null;
  deal?: { title: string } | null;
}

interface User {
  id: string;
  name: string;
  role: string;
}

type ViewMode = "month" | "week" | "day";

// ── Colour / icon config ───────────────────────────────────────────────

const TYPE_CONFIG: Record<
  ActivityType,
  { label: string; colour: string; bg: string; border: string; icon: typeof Phone }
> = {
  CALL: { label: "Calls", colour: "text-blue-700", bg: "bg-blue-500", border: "border-blue-200", icon: Phone },
  EMAIL: { label: "Emails", colour: "text-indigo-700", bg: "bg-indigo-500", border: "border-indigo-200", icon: Mail },
  MEETING: { label: "Meetings", colour: "text-amber-700", bg: "bg-amber-500", border: "border-amber-200", icon: CalendarIcon },
  TASK: { label: "Tasks", colour: "text-slate-700", bg: "bg-slate-500", border: "border-slate-200", icon: CheckSquare },
  NOTE: { label: "Notes", colour: "text-purple-700", bg: "bg-purple-500", border: "border-purple-200", icon: StickyNote },
  FOLLOW_UP: { label: "Follow-ups", colour: "text-orange-700", bg: "bg-orange-500", border: "border-orange-200", icon: ArrowRight },
};

const TYPES = Object.keys(TYPE_CONFIG) as ActivityType[];

// ── Helper: group activities by date key ───────────────────────────────

function groupByDate(activities: Activity[]): Record<string, Activity[]> {
  const map: Record<string, Activity[]> = {};
  activities.forEach((a) => {
    const dateKey = a.dueDate
      ? format(new Date(a.dueDate), "yyyy-MM-dd")
      : format(new Date(a.createdAt), "yyyy-MM-dd");
    if (!map[dateKey]) map[dateKey] = [];
    map[dateKey].push(a);
  });
  return map;
}

function typeCounts(activities: Activity[]): Record<ActivityType, number> {
  const counts = Object.fromEntries(TYPES.map((t) => [t, 0])) as Record<ActivityType, number>;
  activities.forEach((a) => {
    if (counts[a.type] !== undefined) counts[a.type]++;
  });
  return counts;
}

// ── Component ──────────────────────────────────────────────────────────

export default function ActivitiesPage() {
  const router = useRouter();

  // Data
  const [activities, setActivities] = useState<Activity[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);

  // Filters
  const [filterAgent, setFilterAgent] = useState<string>("");
  const [filterType, setFilterType] = useState<string>("");

  // Calendar state
  const [viewMode, setViewMode] = useState<ViewMode>("month");
  const [currentDate, setCurrentDate] = useState(new Date());
  const [selectedDay, setSelectedDay] = useState<string | null>(null);

  // ── Data fetching ──

  useEffect(() => {
    Promise.all([
      fetch("/api/activities").then((r) => r.json()),
      fetch("/api/users").then((r) => r.json()),
    ])
      .then(([acts, usrs]) => {
        setActivities(acts);
        setUsers(usrs);
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  // ── Filtered data ──

  const filtered = useMemo(() => {
    let list = activities;
    if (filterAgent) list = list.filter((a) => a.owner?.id === filterAgent);
    if (filterType) list = list.filter((a) => a.type === filterType);
    return list;
  }, [activities, filterAgent, filterType]);

  const byDate = useMemo(() => groupByDate(filtered), [filtered]);

  // ── Calendar navigation ──

  const navigateBack = useCallback(() => {
    if (viewMode === "month") setCurrentDate((d) => subMonths(d, 1));
    else if (viewMode === "week") setCurrentDate((d) => subWeeks(d, 1));
    else setCurrentDate((d) => subDays(d, 1));
  }, [viewMode]);

  const navigateForward = useCallback(() => {
    if (viewMode === "month") setCurrentDate((d) => addMonths(d, 1));
    else if (viewMode === "week") setCurrentDate((d) => addWeeks(d, 1));
    else setCurrentDate((d) => addDays(d, 1));
  }, [viewMode]);

  // ── Calendar days for current view ──

  const calendarDays = useMemo(() => {
    if (viewMode === "month") {
      const monthStart = startOfMonth(currentDate);
      const monthEnd = endOfMonth(currentDate);
      const calStart = startOfWeek(monthStart, { weekStartsOn: 1 });
      const calEnd = endOfWeek(monthEnd, { weekStartsOn: 1 });
      return eachDayOfInterval({ start: calStart, end: calEnd });
    } else if (viewMode === "week") {
      const weekStart = startOfWeek(currentDate, { weekStartsOn: 1 });
      const weekEnd = endOfWeek(currentDate, { weekStartsOn: 1 });
      return eachDayOfInterval({ start: weekStart, end: weekEnd });
    } else {
      return [currentDate];
    }
  }, [currentDate, viewMode]);

  // ── Summary totals for current view ──

  const viewTotals = useMemo(() => {
    const counts = Object.fromEntries(TYPES.map((t) => [t, 0])) as Record<ActivityType, number>;
    let completed = 0;
    let pending = 0;
    calendarDays.forEach((day) => {
      const key = format(day, "yyyy-MM-dd");
      const dayActs = byDate[key] || [];
      dayActs.forEach((a) => {
        counts[a.type]++;
        if (a.completedAt) completed++;
        else pending++;
      });
    });
    return { counts, completed, pending, total: completed + pending };
  }, [calendarDays, byDate]);

  // ── Selected day detail ──

  const selectedDayActivities = useMemo(() => {
    if (!selectedDay) return [];
    return byDate[selectedDay] || [];
  }, [selectedDay, byDate]);

  // ── View title ──

  const viewTitle = useMemo(() => {
    if (viewMode === "month") return format(currentDate, "MMMM yyyy");
    if (viewMode === "week") {
      const ws = startOfWeek(currentDate, { weekStartsOn: 1 });
      const we = endOfWeek(currentDate, { weekStartsOn: 1 });
      return `${format(ws, "d MMM")} – ${format(we, "d MMM yyyy")}`;
    }
    return format(currentDate, "EEEE, d MMMM yyyy");
  }, [currentDate, viewMode]);

  // ── Mini bar chart for a day cell ──

  const MiniBar = ({ day }: { day: Date }) => {
    const key = format(day, "yyyy-MM-dd");
    const dayActs = byDate[key] || [];
    if (dayActs.length === 0) return null;
    const counts = typeCounts(dayActs);
    const maxHeight = 28;
    const maxVal = Math.max(...TYPES.map((t) => counts[t]), 1);

    return (
      <div className="flex items-end gap-[2px] h-7 mt-0.5">
        {TYPES.map((t) => {
          if (counts[t] === 0) return null;
          const h = Math.max(4, Math.round((counts[t] / maxVal) * maxHeight));
          return (
            <div
              key={t}
              className={`w-[6px] rounded-sm ${TYPE_CONFIG[t].bg}`}
              style={{ height: `${h}px` }}
              title={`${counts[t]} ${TYPE_CONFIG[t].label.toLowerCase()}`}
            />
          );
        })}
      </div>
    );
  };

  if (loading) {
    return (
      <div>
        <PageHeader title="Activities" />
        <div className="p-8 flex items-center gap-2 text-slate-400">
          <Loader2 className="w-5 h-5 animate-spin" /> Loading activities…
        </div>
      </div>
    );
  }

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
        {/* ── Toolbar ─────────────────────────────────────────── */}
        <div className="flex flex-wrap items-center gap-3 mb-6">
          {/* View mode */}
          <div className="flex bg-slate-100 rounded-lg p-0.5">
            {(["day", "week", "month"] as ViewMode[]).map((m) => (
              <button
                key={m}
                onClick={() => setViewMode(m)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors capitalize ${
                  viewMode === m
                    ? "bg-white text-slate-900 shadow-sm"
                    : "text-slate-500 hover:text-slate-700"
                }`}
              >
                {m}
              </button>
            ))}
          </div>

          {/* Navigation */}
          <div className="flex items-center gap-1">
            <button
              onClick={navigateBack}
              className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              onClick={() => setCurrentDate(new Date())}
              className="px-3 py-1.5 text-xs font-medium rounded-lg hover:bg-slate-100 text-slate-700"
            >
              Today
            </button>
            <button
              onClick={navigateForward}
              className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
            <span className="text-sm font-semibold text-slate-900 ml-2">
              {viewTitle}
            </span>
          </div>

          <div className="flex-1" />

          {/* Sales agent filter */}
          <select
            value={filterAgent}
            onChange={(e) => setFilterAgent(e.target.value)}
            className="px-3 py-1.5 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
          >
            <option value="">All agents</option>
            {users.map((u) => (
              <option key={u.id} value={u.id}>
                {u.name}
              </option>
            ))}
          </select>

          {/* Type filter */}
          <select
            value={filterType}
            onChange={(e) => setFilterType(e.target.value)}
            className="px-3 py-1.5 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
          >
            <option value="">All types</option>
            {TYPES.map((t) => (
              <option key={t} value={t}>
                {TYPE_CONFIG[t].label}
              </option>
            ))}
          </select>
        </div>

        {/* ── Summary bar ─────────────────────────────────────── */}
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3 mb-6">
          {TYPES.map((t) => {
            const Icon = TYPE_CONFIG[t].icon;
            return (
              <div
                key={t}
                className="bg-white border border-slate-200 rounded-xl p-3 flex items-center gap-2"
              >
                <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${TYPE_CONFIG[t].bg} text-white`}>
                  <Icon className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-lg font-bold text-slate-900">{viewTotals.counts[t]}</div>
                  <div className="text-[10px] text-slate-500">{TYPE_CONFIG[t].label}</div>
                </div>
              </div>
            );
          })}
          <div className="bg-white border border-slate-200 rounded-xl p-3">
            <div className="text-lg font-bold text-green-600">{viewTotals.completed}</div>
            <div className="text-[10px] text-slate-500">Completed</div>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-3">
            <div className="text-lg font-bold text-amber-600">{viewTotals.pending}</div>
            <div className="text-[10px] text-slate-500">Pending</div>
          </div>
        </div>

        {/* ── Calendar grid ───────────────────────────────────── */}
        {viewMode === "month" && (
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden mb-6">
            {/* Day headers */}
            <div className="grid grid-cols-7 border-b border-slate-100">
              {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => (
                <div key={d} className="text-center text-[10px] font-semibold text-slate-500 uppercase py-2">
                  {d}
                </div>
              ))}
            </div>

            {/* Day cells */}
            <div className="grid grid-cols-7">
              {calendarDays.map((day) => {
                const key = format(day, "yyyy-MM-dd");
                const dayActs = byDate[key] || [];
                const inMonth = isSameMonth(day, currentDate);
                const today = isToday(day);
                const isSelected = selectedDay === key;

                return (
                  <button
                    key={key}
                    onClick={() => setSelectedDay(isSelected ? null : key)}
                    className={`min-h-[80px] p-1.5 border-b border-r border-slate-100 text-left transition-colors ${
                      isSelected
                        ? "bg-indigo-50 ring-2 ring-inset ring-indigo-400"
                        : today
                          ? "bg-blue-50/50"
                          : inMonth
                            ? "hover:bg-slate-50"
                            : "bg-slate-50/50"
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span
                        className={`text-xs font-medium ${
                          today
                            ? "bg-indigo-600 text-white w-5 h-5 rounded-full flex items-center justify-center"
                            : inMonth
                              ? "text-slate-700"
                              : "text-slate-400"
                        }`}
                      >
                        {format(day, "d")}
                      </span>
                      {dayActs.length > 0 && (
                        <span className="text-[10px] font-medium text-slate-500">
                          {dayActs.length}
                        </span>
                      )}
                    </div>
                    <MiniBar day={day} />
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {viewMode === "week" && (
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden mb-6">
            <div className="grid grid-cols-7 divide-x divide-slate-100">
              {calendarDays.map((day) => {
                const key = format(day, "yyyy-MM-dd");
                const dayActs = byDate[key] || [];
                const today = isToday(day);
                const isSelected = selectedDay === key;

                return (
                  <button
                    key={key}
                    onClick={() => setSelectedDay(isSelected ? null : key)}
                    className={`min-h-[120px] p-3 text-left transition-colors ${
                      isSelected
                        ? "bg-indigo-50 ring-2 ring-inset ring-indigo-400"
                        : today
                          ? "bg-blue-50/50"
                          : "hover:bg-slate-50"
                    }`}
                  >
                    <div className="text-center mb-2">
                      <div className="text-[10px] text-slate-500 uppercase font-medium">
                        {format(day, "EEE")}
                      </div>
                      <div
                        className={`text-lg font-bold ${
                          today
                            ? "bg-indigo-600 text-white w-8 h-8 rounded-full flex items-center justify-center mx-auto"
                            : "text-slate-900"
                        }`}
                      >
                        {format(day, "d")}
                      </div>
                    </div>
                    {dayActs.length > 0 && (
                      <div className="text-center text-xs text-slate-600 font-medium mb-1">
                        {dayActs.length} {dayActs.length === 1 ? "activity" : "activities"}
                      </div>
                    )}
                    <MiniBar day={day} />
                    {/* Small list of activities for week view */}
                    <div className="mt-2 space-y-1">
                      {dayActs.slice(0, 4).map((a) => {
                        const Icon = TYPE_CONFIG[a.type]?.icon || CheckSquare;
                        return (
                          <div
                            key={a.id}
                            className="flex items-center gap-1 text-[10px] text-slate-600 truncate"
                          >
                            <Icon className="w-2.5 h-2.5 flex-shrink-0" />
                            <span className="truncate">{a.subject}</span>
                          </div>
                        );
                      })}
                      {dayActs.length > 4 && (
                        <div className="text-[10px] text-slate-400">
                          +{dayActs.length - 4} more
                        </div>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {viewMode === "day" && (
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden mb-6 p-6">
            {(() => {
              const key = format(currentDate, "yyyy-MM-dd");
              const dayActs = byDate[key] || [];
              if (dayActs.length === 0) {
                return (
                  <div className="text-center py-12 text-slate-400 text-sm">
                    No activities for this day.
                  </div>
                );
              }

              const counts = typeCounts(dayActs);
              const maxVal = Math.max(...TYPES.map((t) => counts[t]), 1);

              return (
                <>
                  {/* Bar chart */}
                  <div className="flex items-end gap-4 justify-center mb-8 h-40">
                    {TYPES.map((t) => {
                      if (counts[t] === 0) return null;
                      const h = Math.max(16, Math.round((counts[t] / maxVal) * 140));
                      return (
                        <div key={t} className="flex flex-col items-center gap-1">
                          <span className="text-xs font-bold text-slate-900">{counts[t]}</span>
                          <div
                            className={`w-10 rounded-t-md ${TYPE_CONFIG[t].bg}`}
                            style={{ height: `${h}px` }}
                          />
                          <span className="text-[10px] text-slate-500">{TYPE_CONFIG[t].label}</span>
                        </div>
                      );
                    })}
                  </div>

                  {/* Activity list */}
                  <div className="space-y-2">
                    {dayActs
                      .sort((a, b) => {
                        const da = a.dueDate ? new Date(a.dueDate).getTime() : new Date(a.createdAt).getTime();
                        const db = b.dueDate ? new Date(b.dueDate).getTime() : new Date(b.createdAt).getTime();
                        return da - db;
                      })
                      .map((a) => {
                        const Icon = TYPE_CONFIG[a.type]?.icon || CheckSquare;
                        const overdue = a.dueDate && isPast(new Date(a.dueDate)) && !a.completedAt;
                        return (
                          <div
                            key={a.id}
                            onClick={() => router.push(`/activities/${a.id}`)}
                            className={`flex items-center gap-3 p-3 rounded-lg border cursor-pointer transition-colors hover:bg-slate-50 ${
                              overdue ? "border-red-200 bg-red-50/50" : "border-slate-200"
                            }`}
                          >
                            <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${TYPE_CONFIG[a.type].bg} text-white flex-shrink-0`}>
                              <Icon className="w-4 h-4" />
                            </div>
                            <div className="flex-1 min-w-0">
                              <div className="text-sm font-medium text-slate-900 truncate">
                                {a.subject}
                              </div>
                              <div className="text-[11px] text-slate-500">
                                {a.owner?.name}
                                {a.contact && ` · ${a.contact.firstName} ${a.contact.lastName}`}
                                {a.company && ` · ${a.company.name}`}
                              </div>
                            </div>
                            <div className="flex items-center gap-2">
                              {a.dueDate && (
                                <span className={`text-[11px] ${overdue ? "text-red-600 font-medium" : "text-slate-500"}`}>
                                  {format(new Date(a.dueDate), "HH:mm")}
                                </span>
                              )}
                              <span
                                className={`text-[10px] font-medium px-1.5 py-0.5 rounded ${
                                  a.completedAt
                                    ? "bg-green-100 text-green-700"
                                    : "bg-amber-100 text-amber-700"
                                }`}
                              >
                                {a.completedAt ? "Done" : "Pending"}
                              </span>
                            </div>
                          </div>
                        );
                      })}
                  </div>
                </>
              );
            })()}
          </div>
        )}

        {/* ── Selected day detail panel (month/week views) ──── */}
        {selectedDay && viewMode !== "day" && (
          <div className="bg-white border border-slate-200 rounded-xl p-4 mb-6">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-semibold text-slate-900">
                {format(new Date(selectedDay + "T00:00:00"), "EEEE, d MMMM yyyy")}
                <span className="text-slate-500 font-normal ml-2">
                  · {selectedDayActivities.length} {selectedDayActivities.length === 1 ? "activity" : "activities"}
                </span>
              </h3>
              <button
                onClick={() => {
                  setCurrentDate(new Date(selectedDay + "T00:00:00"));
                  setViewMode("day");
                  setSelectedDay(null);
                }}
                className="text-xs text-indigo-600 hover:text-indigo-700 font-medium"
              >
                View full day →
              </button>
            </div>

            {selectedDayActivities.length === 0 ? (
              <p className="text-xs text-slate-400 py-4 text-center">No activities.</p>
            ) : (
              <div className="space-y-2">
                {selectedDayActivities
                  .sort((a, b) => {
                    const da = a.dueDate ? new Date(a.dueDate).getTime() : new Date(a.createdAt).getTime();
                    const db = b.dueDate ? new Date(b.dueDate).getTime() : new Date(b.createdAt).getTime();
                    return da - db;
                  })
                  .map((a) => {
                    const Icon = TYPE_CONFIG[a.type]?.icon || CheckSquare;
                    const overdue = a.dueDate && isPast(new Date(a.dueDate)) && !a.completedAt;
                    return (
                      <div
                        key={a.id}
                        onClick={() => router.push(`/activities/${a.id}`)}
                        className={`flex items-center gap-3 p-3 rounded-lg border cursor-pointer transition-colors hover:bg-slate-50 ${
                          overdue ? "border-red-200 bg-red-50/50" : "border-slate-100"
                        }`}
                      >
                        <div className={`w-7 h-7 rounded-lg flex items-center justify-center ${TYPE_CONFIG[a.type].bg} text-white flex-shrink-0`}>
                          <Icon className="w-3.5 h-3.5" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="text-sm font-medium text-slate-900 truncate">{a.subject}</div>
                          <div className="text-[11px] text-slate-500">
                            {a.owner?.name}
                            {a.contact && ` · ${a.contact.firstName} ${a.contact.lastName}`}
                            {a.company && ` · ${a.company.name}`}
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          {a.dueDate && (
                            <span className={`text-[11px] ${overdue ? "text-red-600 font-medium" : "text-slate-500"}`}>
                              {format(new Date(a.dueDate), "HH:mm")}
                            </span>
                          )}
                          <span
                            className={`text-[10px] font-medium px-1.5 py-0.5 rounded ${
                              a.completedAt
                                ? "bg-green-100 text-green-700"
                                : "bg-amber-100 text-amber-700"
                            }`}
                          >
                            {a.completedAt ? "Done" : "Pending"}
                          </span>
                        </div>
                      </div>
                    );
                  })}
              </div>
            )}
          </div>
        )}

        {/* ── Legend ───────────────────────────────────────────── */}
        <div className="flex flex-wrap items-center gap-3 text-[10px] text-slate-500">
          <span className="font-semibold uppercase tracking-wide">Bar legend:</span>
          {TYPES.map((t) => (
            <div key={t} className="flex items-center gap-1">
              <span className={`w-2.5 h-2.5 rounded-sm ${TYPE_CONFIG[t].bg}`} />
              {TYPE_CONFIG[t].label}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
