"use client";

/**
 * Sales Rooms hub page.
 *
 * Lists every sales room the user can see with:
 *   - RAG heat indicator (red=cold, amber=warm, green=hot) so Ross can scan
 *     the pipeline at a glance
 *   - Deal/company context
 *   - Visitor + event totals
 *   - Last activity (relative)
 *   - Open + copy-link actions
 *
 * Filters: status pill bar + free-text search across title/company.
 */

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import PageHeader from "@/components/page-header";
import {
  DoorOpen,
  ExternalLink,
  Copy,
  Check,
  Search,
  Users,
  Activity,
  Clock,
} from "lucide-react";
import { formatDistanceToNow } from "date-fns";

interface Room {
  id: string;
  slug: string;
  title: string;
  subtitle: string | null;
  status: "DRAFT" | "ACTIVE" | "WON" | "LOST" | "ARCHIVED";
  heatScore: number;
  heatStatus: "cold" | "warm" | "hot";
  lastActivityAt: string | null;
  createdAt: string;
  deal: { id: string; title: string } | null;
  company: { id: string; name: string } | null;
  owner: { id: string; name: string } | null;
  _count: { visitors: number; events: number };
}

type StatusFilter = "ALL" | "DRAFT" | "ACTIVE" | "WON" | "LOST" | "ARCHIVED";

export default function SalesRoomsPage() {
  const [rooms, setRooms] = useState<Room[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("ALL");
  const [search, setSearch] = useState("");
  const [copiedId, setCopiedId] = useState<string | null>(null);

  useEffect(() => {
    const fetchRooms = async () => {
      setLoading(true);
      try {
        const url =
          statusFilter === "ALL"
            ? "/api/sales-rooms"
            : `/api/sales-rooms?status=${statusFilter}`;
        const res = await fetch(url);
        if (!res.ok) throw new Error("Failed to load rooms");
        setRooms(await res.json());
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to load rooms");
      } finally {
        setLoading(false);
      }
    };
    fetchRooms();
  }, [statusFilter]);

  const filtered = useMemo(() => {
    const needle = search.trim().toLowerCase();
    if (!needle) return rooms;
    return rooms.filter((r) =>
      [r.title, r.company?.name, r.deal?.title, r.slug, r.owner?.name]
        .filter(Boolean)
        .some((v) => v!.toLowerCase().includes(needle))
    );
  }, [rooms, search]);

  const copyLink = async (room: Room) => {
    const url = `${window.location.origin}/r/${room.slug}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedId(room.id);
      setTimeout(() => setCopiedId((c) => (c === room.id ? null : c)), 2000);
    } catch {
      // ignore
    }
  };

  const heatDot = (status: "cold" | "warm" | "hot") => {
    if (status === "hot") return "bg-green-500";
    if (status === "warm") return "bg-amber-500";
    return "bg-red-500";
  };

  const heatLabel = (status: "cold" | "warm" | "hot") => {
    if (status === "hot") return "Hot";
    if (status === "warm") return "Warm";
    return "Cold";
  };

  const heatBadge = (status: "cold" | "warm" | "hot") => {
    if (status === "hot") return "bg-green-100 text-green-800 border-green-300";
    if (status === "warm") return "bg-amber-100 text-amber-800 border-amber-300";
    return "bg-red-100 text-red-800 border-red-300";
  };

  const statusBadge = (status: Room["status"]) => {
    switch (status) {
      case "ACTIVE":
        return "bg-indigo-100 text-indigo-800 border-indigo-300";
      case "WON":
        return "bg-green-100 text-green-800 border-green-300";
      case "LOST":
        return "bg-red-100 text-red-800 border-red-300";
      case "ARCHIVED":
        return "bg-slate-100 text-slate-600 border-slate-300";
      case "DRAFT":
      default:
        return "bg-amber-100 text-amber-800 border-amber-300";
    }
  };

  const statusTabs: StatusFilter[] = ["ALL", "DRAFT", "ACTIVE", "WON", "LOST", "ARCHIVED"];

  // Quick stats — keep them pipeline-oriented so the hub is useful as a landing
  const stats = useMemo(() => {
    const active = rooms.filter((r) => r.status === "ACTIVE" || r.status === "DRAFT");
    const hot = rooms.filter((r) => r.heatStatus === "hot").length;
    const warm = rooms.filter((r) => r.heatStatus === "warm").length;
    const cold = rooms.filter((r) => r.heatStatus === "cold").length;
    return { total: rooms.length, active: active.length, hot, warm, cold };
  }, [rooms]);

  return (
    <div>
      <PageHeader
        title="Sales Rooms"
        subtitle="Branded, buyer-facing deal spaces with engagement tracking"
      />

      <div className="p-8">
        {/* Stats row */}
        <div className="grid grid-cols-2 md:grid-cols-5 gap-3 mb-6">
          <StatCard label="Total rooms" value={stats.total} />
          <StatCard label="Active" value={stats.active} accent="bg-indigo-50 text-indigo-700" />
          <StatCard label="Hot" value={stats.hot} accent="bg-green-50 text-green-700" />
          <StatCard label="Warm" value={stats.warm} accent="bg-amber-50 text-amber-700" />
          <StatCard label="Cold" value={stats.cold} accent="bg-red-50 text-red-700" />
        </div>

        {/* Filter bar */}
        <div className="flex flex-wrap items-center gap-3 mb-4">
          <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-lg">
            {statusTabs.map((tab) => (
              <button
                key={tab}
                onClick={() => setStatusFilter(tab)}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold uppercase tracking-wide transition-colors ${
                  statusFilter === tab
                    ? "bg-white text-slate-900 shadow-sm"
                    : "text-slate-500 hover:text-slate-700"
                }`}
              >
                {tab === "ALL" ? "All" : tab.toLowerCase()}
              </button>
            ))}
          </div>

          <div className="flex-1 min-w-[220px] relative">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by room, company, or deal…"
              className="w-full pl-9 pr-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
        </div>

        {/* Table */}
        {loading ? (
          <div className="bg-white border border-slate-200 rounded-xl p-12 text-center text-slate-400">
            Loading sales rooms…
          </div>
        ) : error ? (
          <div className="bg-red-50 border border-red-200 rounded-xl p-6 text-sm text-red-700">
            {error}
          </div>
        ) : filtered.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-xl p-12 text-center">
            <DoorOpen className="w-12 h-12 mx-auto mb-3 text-slate-300" />
            <h3 className="text-base font-semibold text-slate-700 mb-1">No sales rooms yet</h3>
            <p className="text-sm text-slate-500 max-w-sm mx-auto">
              Create your first sales room from a deal to give buyers a branded space with
              pricing, docs, and next steps — and start tracking their engagement.
            </p>
          </div>
        ) : (
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 border-b border-slate-200">
                  <tr>
                    <th className="text-left px-4 py-3 font-semibold text-slate-600">Room</th>
                    <th className="text-left px-4 py-3 font-semibold text-slate-600">Heat</th>
                    <th className="text-left px-4 py-3 font-semibold text-slate-600">Status</th>
                    <th className="text-left px-4 py-3 font-semibold text-slate-600">Owner</th>
                    <th className="text-left px-4 py-3 font-semibold text-slate-600">Visitors</th>
                    <th className="text-left px-4 py-3 font-semibold text-slate-600">Activity</th>
                    <th className="text-left px-4 py-3 font-semibold text-slate-600">Last seen</th>
                    <th className="text-right px-4 py-3 font-semibold text-slate-600">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filtered.map((room) => (
                    <tr key={room.id} className="hover:bg-slate-50/60 transition-colors">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <span className={`w-2 h-2 rounded-full ${heatDot(room.heatStatus)}`} />
                          <Link
                            href={`/sales-rooms/${room.id}`}
                            className="font-semibold text-slate-900 hover:text-indigo-700 truncate max-w-[280px]"
                          >
                            {room.title}
                          </Link>
                        </div>
                        <div className="text-xs text-slate-500 ml-4">
                          {room.company?.name || "—"}
                          {room.deal && (
                            <>
                              {" · "}
                              <Link
                                href={`/deals/${room.deal.id}`}
                                className="hover:text-indigo-700"
                              >
                                {room.deal.title}
                              </Link>
                            </>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <span
                            className={`text-[10px] font-semibold uppercase tracking-wide px-2 py-0.5 rounded-full border ${heatBadge(
                              room.heatStatus
                            )}`}
                          >
                            {heatLabel(room.heatStatus)}
                          </span>
                          <span className="text-xs text-slate-400">{room.heatScore}</span>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`text-[10px] font-semibold uppercase tracking-wide px-2 py-0.5 rounded-full border ${statusBadge(
                            room.status
                          )}`}
                        >
                          {room.status}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-slate-700">{room.owner?.name || "—"}</td>
                      <td className="px-4 py-3 text-slate-700">
                        <span className="inline-flex items-center gap-1">
                          <Users className="w-3.5 h-3.5 text-slate-400" />
                          {room._count.visitors}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-slate-700">
                        <span className="inline-flex items-center gap-1">
                          <Activity className="w-3.5 h-3.5 text-slate-400" />
                          {room._count.events}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-slate-500 text-xs">
                        {room.lastActivityAt ? (
                          <span className="inline-flex items-center gap-1">
                            <Clock className="w-3.5 h-3.5" />
                            {formatDistanceToNow(new Date(room.lastActivityAt), {
                              addSuffix: true,
                            })}
                          </span>
                        ) : (
                          <span className="italic">Not opened</span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            onClick={() => copyLink(room)}
                            className="flex items-center gap-1 px-2 py-1 rounded border border-slate-300 text-xs text-slate-600 hover:bg-slate-50"
                            title="Copy buyer link"
                          >
                            {copiedId === room.id ? (
                              <Check className="w-3 h-3 text-green-600" />
                            ) : (
                              <Copy className="w-3 h-3" />
                            )}
                          </button>
                          <a
                            href={`/r/${room.slug}`}
                            target="_blank"
                            rel="noreferrer"
                            className="flex items-center gap-1 px-2 py-1 rounded bg-indigo-600 text-white text-xs hover:bg-indigo-700"
                            title="Open buyer-facing room"
                          >
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function StatCard({
  label,
  value,
  accent,
}: {
  label: string;
  value: number;
  accent?: string;
}) {
  return (
    <div className="bg-white border border-slate-200 rounded-xl p-4">
      <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wide">
        {label}
      </div>
      <div
        className={`mt-1 text-2xl font-bold ${accent ? "" : "text-slate-900"} ${
          accent ? `inline-block px-2 py-0.5 rounded ${accent}` : ""
        }`}
      >
        {value}
      </div>
    </div>
  );
}
