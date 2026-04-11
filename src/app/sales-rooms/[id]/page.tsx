"use client";

/**
 * Sales room detail page (seller-side).
 *
 * Shows everything Ross needs to see about a single room:
 *   - Header with title, heat, status controls, and buyer link actions
 *   - Visitor list with last-seen and visit counts
 *   - Per-block engagement (how many views each block has had)
 *   - Recent activity timeline
 *
 * Block editing: Phase 2 adds the ability to add, delete, and reorder blocks
 * directly on this page using native HTML5 drag-and-drop. Block payload edits
 * still go through the detail page (for MAP items) or block-specific UI in
 * future phases — right now blocks are create-once, delete-or-reorder.
 */

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import PageHeader from "@/components/page-header";
import BlockForm, { type BlockPayload } from "@/components/block-form";
import {
  ChevronLeft,
  ExternalLink,
  Copy,
  Check,
  Users,
  Clock,
  Activity,
  DoorOpen,
  Eye,
  FileText,
  Video,
  Image as ImageIcon,
  DollarSign,
  ScrollText,
  ListChecks,
  Sparkles,
  Pencil,
  X as XIcon,
  Plus,
  Trash2,
  GripVertical,
  Library,
  MessageSquare,
  Send,
  Loader2,
} from "lucide-react";
import { format, formatDistanceToNow } from "date-fns";

type HeatStatus = "cold" | "warm" | "hot";
type RoomStatus = "DRAFT" | "ACTIVE" | "WON" | "LOST" | "ARCHIVED";

interface Block {
  id: string;
  type: string;
  title: string;
  order: number;
}

interface MapItem {
  id: string;
  title: string;
  description: string | null;
  ownerSide: "SELLER" | "BUYER";
  dueDate: string | null;
  isDone: boolean;
  doneAt: string | null;
  order: number;
}

interface Visitor {
  id: string;
  email: string | null;
  name: string | null;
  jobTitle: string | null;
  firstSeenAt: string;
  lastSeenAt: string;
  visitCount: number;
}

interface RoomEvent {
  id: string;
  type: string;
  blockId: string | null;
  createdAt: string;
  visitor: { id: string; email: string | null; name: string | null } | null;
}

interface Room {
  id: string;
  slug: string;
  title: string;
  subtitle: string | null;
  status: RoomStatus;
  heatScore: number;
  heatStatus: HeatStatus;
  lastActivityAt: string | null;
  createdAt: string;
  deal: { id: string; title: string } | null;
  company: { id: string; name: string } | null;
  owner: { id: string; name: string } | null;
  blocks: Block[];
  mapItems: MapItem[];
  visitors: Visitor[];
  recentEvents: RoomEvent[];
  _count: { events: number };
}

const BLOCK_ICON: Record<string, React.ReactNode> = {
  WELCOME: <Sparkles className="w-4 h-4" />,
  DOCUMENT: <FileText className="w-4 h-4" />,
  VIDEO: <Video className="w-4 h-4" />,
  IMAGE: <ImageIcon className="w-4 h-4" />,
  RATE_CARD: <DollarSign className="w-4 h-4" />,
  TRANSCRIPT: <ScrollText className="w-4 h-4" />,
  NEXT_STEPS: <ListChecks className="w-4 h-4" />,
  CUSTOM: <FileText className="w-4 h-4" />,
};

const EVENT_LABELS: Record<string, string> = {
  ROOM_OPENED: "Opened room",
  VISITOR_IDENTIFIED: "Identified themselves",
  BLOCK_VIEWED: "Viewed block",
  DOC_DOWNLOADED: "Downloaded doc",
  VIDEO_STARTED: "Started video",
  VIDEO_PROGRESS: "Watched video",
  VIDEO_COMPLETED: "Finished video",
  RATE_CARD_VIEWED: "Viewed rate card",
  TRANSCRIPT_VIEWED: "Viewed transcript",
  CTA_CLICKED: "Clicked CTA",
  COMMENT_ADDED: "Commented",
  MAP_ITEM_TOGGLED: "Updated next step",
  ROOM_FORWARDED: "Forwarded room",
};

export default function SalesRoomDetailPage() {
  const router = useRouter();
  const params = useParams();
  const roomId = params.id as string;

  const [room, setRoom] = useState<Room | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [editingTitle, setEditingTitle] = useState(false);
  const [titleInput, setTitleInput] = useState("");
  const [savingTitle, setSavingTitle] = useState(false);

  // Block editor state
  const [showAddBlock, setShowAddBlock] = useState(false);
  const [addBlockMode, setAddBlockMode] = useState<"library" | "custom">("library");
  const [savingBlock, setSavingBlock] = useState(false);
  const [dragBlockId, setDragBlockId] = useState<string | null>(null);
  const [dropTargetId, setDropTargetId] = useState<string | null>(null);

  // Conversation state
  interface RoomMessage {
    id: string;
    fromSide: "BUYER" | "SELLER";
    body: string;
    createdAt: string;
    visitor: { id: string; name: string | null; email: string | null; jobTitle: string | null } | null;
    sender: { id: string; name: string } | null;
  }
  const [messages, setMessages] = useState<RoomMessage[]>([]);
  const [messagesLoading, setMessagesLoading] = useState(false);
  const [replyDraft, setReplyDraft] = useState("");
  const [sendingReply, setSendingReply] = useState(false);

  // Resource library state (for picking existing items on this page)
  interface LibraryItem {
    id: string;
    title: string;
    description: string | null;
    type: string;
    category: string;
  }
  const [library, setLibrary] = useState<LibraryItem[]>([]);
  const [loadingLibrary, setLoadingLibrary] = useState(false);
  const [librarySearch, setLibrarySearch] = useState("");

  const fetchRoom = async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/sales-rooms/${roomId}`);
      if (!res.ok) throw new Error("Failed to load room");
      const data = await res.json();
      setRoom(data);
      setTitleInput(data.title);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load room");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRoom();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roomId]);

  // Load the conversation thread and lightly poll so seller sees new buyer
  // questions without a manual refresh.
  const fetchMessages = async () => {
    setMessagesLoading(true);
    try {
      const res = await fetch(`/api/sales-rooms/${roomId}/messages`);
      if (res.ok) {
        const data = await res.json();
        setMessages(Array.isArray(data) ? data : []);
      }
    } finally {
      setMessagesLoading(false);
    }
  };

  useEffect(() => {
    fetchMessages();
    const t = setInterval(fetchMessages, 15000);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roomId]);

  const sendReply = async () => {
    if (!replyDraft.trim() || sendingReply) return;
    setSendingReply(true);
    try {
      const res = await fetch(`/api/sales-rooms/${roomId}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body: replyDraft.trim() }),
      });
      if (!res.ok) throw new Error("Failed to send reply");
      const created = await res.json();
      setMessages((prev) => [...prev, created]);
      setReplyDraft("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to send reply");
    } finally {
      setSendingReply(false);
    }
  };

  // Lazy-load the library the first time the picker is opened so we don't
  // pay for it on page load for rooms that never get edited.
  useEffect(() => {
    if (!showAddBlock || addBlockMode !== "library" || library.length > 0 || loadingLibrary) return;
    setLoadingLibrary(true);
    fetch("/api/resource-library")
      .then((r) => (r.ok ? r.json() : []))
      .then((items) => setLibrary(Array.isArray(items) ? items : []))
      .catch(() => setLibrary([]))
      .finally(() => setLoadingLibrary(false));
  }, [showAddBlock, addBlockMode, library.length, loadingLibrary]);

  const blockViews = useMemo(() => {
    if (!room) return new Map<string, number>();
    const counts = new Map<string, number>();
    for (const ev of room.recentEvents) {
      if (ev.type === "BLOCK_VIEWED" && ev.blockId) {
        counts.set(ev.blockId, (counts.get(ev.blockId) || 0) + 1);
      }
    }
    return counts;
  }, [room]);

  const copyLink = async () => {
    if (!room) return;
    const url = `${window.location.origin}/r/${room.slug}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore
    }
  };

  const updateStatus = async (status: RoomStatus) => {
    if (!room) return;
    setUpdatingStatus(true);
    try {
      const res = await fetch(`/api/sales-rooms/${roomId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      if (!res.ok) throw new Error("Failed to update status");
      setRoom((prev) => (prev ? { ...prev, status } : prev));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update status");
    } finally {
      setUpdatingStatus(false);
    }
  };

  const saveTitle = async () => {
    if (!room) return;
    const trimmed = titleInput.trim();
    if (!trimmed || trimmed === room.title) {
      setEditingTitle(false);
      return;
    }
    setSavingTitle(true);
    try {
      const res = await fetch(`/api/sales-rooms/${roomId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: trimmed }),
      });
      if (!res.ok) throw new Error("Failed to save");
      setRoom((prev) => (prev ? { ...prev, title: trimmed } : prev));
      setEditingTitle(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save title");
    } finally {
      setSavingTitle(false);
    }
  };

  // ─── Block editor handlers ────────────────────────────────────────────

  const addBlock = async (block: BlockPayload) => {
    if (!room) return;
    setSavingBlock(true);
    try {
      const res = await fetch(`/api/sales-rooms/${roomId}/blocks`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(block),
      });
      if (!res.ok) throw new Error("Failed to add block");
      const created = await res.json();
      setRoom((prev) =>
        prev ? { ...prev, blocks: [...prev.blocks, created] } : prev
      );
      setShowAddBlock(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to add block");
    } finally {
      setSavingBlock(false);
    }
  };

  // Add a block from the library by passing only the libraryItemId — the
  // server copies the payload over so the block is stable going forward.
  const addFromLibrary = async (item: LibraryItem) => {
    if (!room) return;
    setSavingBlock(true);
    try {
      const res = await fetch(`/api/sales-rooms/${roomId}/blocks`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          // server will copy over real type/title from the library row
          type: item.type,
          title: item.title,
          libraryItemId: item.id,
        }),
      });
      if (!res.ok) throw new Error("Failed to add block from library");
      const created = await res.json();
      setRoom((prev) =>
        prev ? { ...prev, blocks: [...prev.blocks, created] } : prev
      );
      setShowAddBlock(false);
      setLibrarySearch("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to add from library");
    } finally {
      setSavingBlock(false);
    }
  };

  const deleteBlock = async (blockId: string) => {
    if (!room) return;
    if (!confirm("Delete this block? The buyer will no longer see it.")) return;
    try {
      const res = await fetch(`/api/sales-rooms/${roomId}/blocks/${blockId}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("Failed to delete block");
      setRoom((prev) =>
        prev ? { ...prev, blocks: prev.blocks.filter((b) => b.id !== blockId) } : prev
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete block");
    }
  };

  // Drag-and-drop reorder using native HTML5 DnD so we don't take a lib
  // dependency. The list item that's being dragged sets dragBlockId on
  // dragStart, the target sets dropTargetId on dragOver for a subtle
  // indicator line, and drop reorders the array + fires the API call.
  const handleDragStart = (blockId: string) => {
    setDragBlockId(blockId);
  };

  const handleDragOver = (e: React.DragEvent, blockId: string) => {
    e.preventDefault();
    if (blockId !== dropTargetId) setDropTargetId(blockId);
  };

  const handleDragEnd = () => {
    setDragBlockId(null);
    setDropTargetId(null);
  };

  const handleDrop = async (targetId: string) => {
    if (!room || !dragBlockId || dragBlockId === targetId) {
      setDragBlockId(null);
      setDropTargetId(null);
      return;
    }

    const fromIdx = room.blocks.findIndex((b) => b.id === dragBlockId);
    const toIdx = room.blocks.findIndex((b) => b.id === targetId);
    if (fromIdx === -1 || toIdx === -1) return;

    // Optimistic: reorder locally first, then send to API.
    const next = [...room.blocks];
    const [moved] = next.splice(fromIdx, 1);
    next.splice(toIdx, 0, moved);

    setRoom((prev) => (prev ? { ...prev, blocks: next } : prev));
    setDragBlockId(null);
    setDropTargetId(null);

    try {
      const res = await fetch(`/api/sales-rooms/${roomId}/blocks/reorder`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ order: next.map((b) => b.id) }),
      });
      if (!res.ok) throw new Error("Failed to save new order");
      const reordered = await res.json();
      setRoom((prev) => (prev ? { ...prev, blocks: reordered } : prev));
    } catch (err) {
      // Revert on error
      setError(err instanceof Error ? err.message : "Failed to reorder");
      fetchRoom();
    }
  };

  const heatBadge = (status: HeatStatus) => {
    if (status === "hot") return "bg-green-100 text-green-800 border-green-300";
    if (status === "warm") return "bg-amber-100 text-amber-800 border-amber-300";
    return "bg-red-100 text-red-800 border-red-300";
  };

  const statusBadge = (status: RoomStatus) => {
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

  if (loading) {
    return (
      <div>
        <PageHeader title="Sales Room" />
        <div className="p-8 text-slate-400">Loading…</div>
      </div>
    );
  }

  if (error || !room) {
    return (
      <div>
        <PageHeader title="Sales Room" />
        <div className="p-8">
          <div className="bg-red-50 border border-red-200 rounded-xl p-6 text-sm text-red-700">
            {error || "Room not found"}
          </div>
        </div>
      </div>
    );
  }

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
                  if (e.key === "Escape") setEditingTitle(false);
                }}
                autoFocus
                disabled={savingTitle}
                className="text-3xl font-bold text-slate-900 bg-white border-2 border-indigo-400 rounded-lg px-3 py-1 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 min-w-[320px]"
              />
              <button
                onClick={saveTitle}
                disabled={savingTitle}
                className="p-2 rounded-lg bg-green-600 text-white hover:bg-green-700 disabled:opacity-60"
              >
                <Check className="w-5 h-5" />
              </button>
              <button
                onClick={() => setEditingTitle(false)}
                disabled={savingTitle}
                className="p-2 rounded-lg bg-slate-200 text-slate-700 hover:bg-slate-300 disabled:opacity-60"
              >
                <XIcon className="w-5 h-5" />
              </button>
            </div>
          ) : (
            <button
              onClick={() => setEditingTitle(true)}
              className="group flex items-center gap-2 text-left"
            >
              <h1 className="text-3xl font-bold text-slate-900 group-hover:text-indigo-700 transition-colors">
                {room.title}
              </h1>
              <Pencil className="w-4 h-4 text-slate-400 opacity-0 group-hover:opacity-100 transition-opacity" />
            </button>
          )
        }
        action={
          <div className="flex items-center gap-2">
            <button
              onClick={copyLink}
              className="flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              {copied ? (
                <>
                  <Check className="w-4 h-4 text-green-600" /> Copied
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4" /> Copy buyer link
                </>
              )}
            </button>
            <a
              href={`/r/${room.slug}`}
              target="_blank"
              rel="noreferrer"
              className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium"
            >
              <ExternalLink className="w-4 h-4" /> Open room
            </a>
          </div>
        }
      />

      <div className="p-8">
        <button
          onClick={() => router.push("/sales-rooms")}
          className="flex items-center gap-2 text-indigo-600 hover:text-indigo-700 mb-6 font-medium"
        >
          <ChevronLeft className="w-4 h-4" />
          Back to sales rooms
        </button>

        {/* Context row */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wide mb-1">
              Deal &amp; company
            </div>
            <div className="text-sm text-slate-900 font-semibold">
              {room.company?.name || "—"}
            </div>
            {room.deal && (
              <Link
                href={`/deals/${room.deal.id}`}
                className="text-xs text-indigo-600 hover:text-indigo-700"
              >
                {room.deal.title} →
              </Link>
            )}
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wide mb-1">
              Heat
            </div>
            <div className="flex items-center gap-2">
              <span
                className={`text-[10px] font-semibold uppercase tracking-wide px-2 py-0.5 rounded-full border ${heatBadge(
                  room.heatStatus
                )}`}
              >
                {room.heatStatus}
              </span>
              <span className="text-lg font-bold text-slate-900">{room.heatScore}</span>
              <span className="text-xs text-slate-500">/ 100</span>
            </div>
            <div className="text-xs text-slate-500 mt-1">
              {room.lastActivityAt
                ? `Last active ${formatDistanceToNow(new Date(room.lastActivityAt), {
                    addSuffix: true,
                  })}`
                : "Not opened yet"}
            </div>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wide mb-2">
              Status
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {(["DRAFT", "ACTIVE", "WON", "LOST"] as RoomStatus[]).map((s) => (
                <button
                  key={s}
                  onClick={() => updateStatus(s)}
                  disabled={updatingStatus || room.status === s}
                  className={`text-[10px] font-semibold uppercase tracking-wide px-2 py-0.5 rounded-full border transition-colors ${
                    room.status === s
                      ? statusBadge(s)
                      : "bg-white text-slate-500 border-slate-300 hover:border-slate-400"
                  }`}
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Conversation console */}
        <section className="bg-white border border-slate-200 rounded-xl mb-6">
          <div className="flex items-center justify-between p-4 border-b border-slate-100">
            <h2 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
              <MessageSquare className="w-4 h-4 text-slate-500" />
              Conversation ({messages.length})
              {messages.some((m) => m.fromSide === "BUYER") && (
                <span className="text-[10px] text-slate-500 font-normal">
                  · buyer questions show here and on the company card
                </span>
              )}
            </h2>
          </div>

          <div className="max-h-96 overflow-y-auto p-4 space-y-3 bg-slate-50/40">
            {messagesLoading && messages.length === 0 ? (
              <div className="text-xs text-slate-400 flex items-center gap-2 justify-center py-6">
                <Loader2 className="w-3.5 h-3.5 animate-spin" /> Loading conversation…
              </div>
            ) : messages.length === 0 ? (
              <div className="text-center py-6 text-sm text-slate-500">
                No questions yet. Buyers can ask questions from the conversation
                console on the right-hand side of their room view.
              </div>
            ) : (
              messages.map((m) => {
                const isSeller = m.fromSide === "SELLER";
                const label = isSeller
                  ? m.sender?.name || "You"
                  : m.visitor?.name || m.visitor?.email || "Buyer";
                return (
                  <div
                    key={m.id}
                    className={`flex ${isSeller ? "justify-end" : "justify-start"}`}
                  >
                    <div
                      className={`max-w-[75%] rounded-2xl px-3 py-2 text-sm ${
                        isSeller
                          ? "bg-indigo-600 text-white rounded-br-sm"
                          : "bg-white border border-slate-200 text-slate-800 rounded-bl-sm"
                      }`}
                    >
                      <div
                        className={`text-[10px] font-semibold mb-0.5 ${
                          isSeller ? "text-indigo-200" : "text-indigo-600"
                        }`}
                      >
                        {label}
                        {!isSeller && m.visitor?.jobTitle && (
                          <span className="font-normal text-slate-400">
                            {" "}· {m.visitor.jobTitle}
                          </span>
                        )}
                      </div>
                      <div className="whitespace-pre-wrap">{m.body}</div>
                      <div
                        className={`text-[10px] mt-1 ${
                          isSeller ? "text-indigo-200" : "text-slate-400"
                        }`}
                      >
                        {format(new Date(m.createdAt), "HH:mm · d MMM")}
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          <div className="p-3 border-t border-slate-100 bg-white">
            <div className="flex items-end gap-2">
              <textarea
                value={replyDraft}
                onChange={(e) => setReplyDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    sendReply();
                  }
                }}
                placeholder="Reply to the buyer…"
                rows={2}
                className="flex-1 resize-none px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
              <button
                onClick={sendReply}
                disabled={!replyDraft.trim() || sendingReply}
                className="flex-shrink-0 h-9 px-3 rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-200 disabled:text-slate-400 text-white text-sm font-medium flex items-center gap-1.5"
              >
                {sendingReply ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Send className="w-4 h-4" />
                )}
                Send
              </button>
            </div>
            <p className="text-[10px] text-slate-400 mt-1.5">
              Press Enter to send · Shift+Enter for a new line
            </p>
          </div>
        </section>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left: visitors + blocks */}
          <div className="lg:col-span-2 space-y-6">
            {/* Visitors */}
            <section className="bg-white border border-slate-200 rounded-xl">
              <div className="flex items-center justify-between p-4 border-b border-slate-100">
                <h2 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
                  <Users className="w-4 h-4 text-slate-500" />
                  Visitors ({room.visitors.length})
                </h2>
              </div>
              {room.visitors.length === 0 ? (
                <div className="p-6 text-sm text-slate-500 text-center">
                  No visitors yet. Share the buyer link to start tracking engagement.
                </div>
              ) : (
                <ul className="divide-y divide-slate-100">
                  {room.visitors.map((v) => (
                    <li key={v.id} className="px-4 py-3 flex items-center justify-between">
                      <div className="min-w-0 flex-1">
                        <div className="text-sm font-medium text-slate-900 truncate">
                          {v.name || v.email || "Anonymous visitor"}
                        </div>
                        <div className="text-xs text-slate-500 truncate">
                          {v.email && v.name ? v.email : ""}
                          {v.jobTitle ? ` · ${v.jobTitle}` : ""}
                        </div>
                      </div>
                      <div className="text-right text-xs text-slate-500 flex-shrink-0 ml-4">
                        <div>{v.visitCount} visit{v.visitCount === 1 ? "" : "s"}</div>
                        <div>
                          {formatDistanceToNow(new Date(v.lastSeenAt), { addSuffix: true })}
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            {/* Blocks + engagement */}
            <section className="bg-white border border-slate-200 rounded-xl">
              <div className="flex items-center justify-between p-4 border-b border-slate-100">
                <h2 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
                  <DoorOpen className="w-4 h-4 text-slate-500" />
                  Blocks ({room.blocks.length})
                </h2>
                <div className="flex items-center gap-3">
                  <span className="text-xs text-slate-500 hidden md:inline">
                    Drag to reorder · views from last 100 events
                  </span>
                  {!showAddBlock && (
                    <button
                      onClick={() => setShowAddBlock(true)}
                      className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-medium"
                    >
                      <Plus className="w-3.5 h-3.5" /> Add block
                    </button>
                  )}
                </div>
              </div>

              {/* Add-block panel: library picker or custom form */}
              {showAddBlock && (
                <div className="p-4 border-b border-slate-100 bg-slate-50">
                  {savingBlock ? (
                    <div className="text-sm text-slate-500 text-center py-4">
                      Saving block…
                    </div>
                  ) : (
                    <>
                      <div className="flex items-center gap-1 mb-4 p-1 bg-white border border-slate-200 rounded-lg w-fit">
                        <button
                          onClick={() => setAddBlockMode("library")}
                          className={`flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-medium transition-colors ${
                            addBlockMode === "library"
                              ? "bg-indigo-600 text-white"
                              : "text-slate-600 hover:bg-slate-100"
                          }`}
                        >
                          <Library className="w-3.5 h-3.5" /> From library
                        </button>
                        <button
                          onClick={() => setAddBlockMode("custom")}
                          className={`flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-medium transition-colors ${
                            addBlockMode === "custom"
                              ? "bg-indigo-600 text-white"
                              : "text-slate-600 hover:bg-slate-100"
                          }`}
                        >
                          <Plus className="w-3.5 h-3.5" /> Custom block
                        </button>
                        <button
                          onClick={() => setShowAddBlock(false)}
                          className="ml-1 px-2 py-1.5 text-xs text-slate-500 hover:text-slate-700"
                        >
                          Cancel
                        </button>
                      </div>

                      {addBlockMode === "library" ? (
                        <div>
                          <input
                            type="text"
                            value={librarySearch}
                            onChange={(e) => setLibrarySearch(e.target.value)}
                            placeholder="Search the library…"
                            className="w-full mb-3 px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                          />
                          {loadingLibrary ? (
                            <p className="text-sm text-slate-500 text-center py-6">
                              Loading library…
                            </p>
                          ) : library.length === 0 ? (
                            <div className="text-center py-6">
                              <p className="text-sm text-slate-500 mb-2">
                                No library items yet.
                              </p>
                              <Link
                                href="/settings/resource-library"
                                className="text-xs font-medium text-indigo-600 hover:text-indigo-700"
                              >
                                Manage resource library →
                              </Link>
                            </div>
                          ) : (() => {
                            const filtered = library.filter((i) => {
                              if (!librarySearch.trim()) return true;
                              const q = librarySearch.toLowerCase();
                              return (
                                i.title.toLowerCase().includes(q) ||
                                (i.description || "").toLowerCase().includes(q) ||
                                i.category.toLowerCase().includes(q) ||
                                i.type.toLowerCase().includes(q)
                              );
                            });
                            if (filtered.length === 0) {
                              return (
                                <p className="text-sm text-slate-500 text-center py-6">
                                  No items match &quot;{librarySearch}&quot;.
                                </p>
                              );
                            }
                            // Group by category
                            const byCategory: Record<string, LibraryItem[]> = {};
                            for (const item of filtered) {
                              const cat = item.category || "OTHER";
                              if (!byCategory[cat]) byCategory[cat] = [];
                              byCategory[cat].push(item);
                            }
                            return (
                              <div className="max-h-80 overflow-y-auto border border-slate-200 rounded-lg bg-white divide-y divide-slate-100">
                                {Object.keys(byCategory).sort().map((cat) => (
                                  <div key={cat} className="p-3">
                                    <div className="text-[10px] font-semibold text-slate-500 uppercase tracking-wide mb-2">
                                      {cat.replace(/_/g, " ")}
                                    </div>
                                    <ul className="space-y-1">
                                      {byCategory[cat].map((item) => (
                                        <li key={item.id}>
                                          <button
                                            onClick={() => addFromLibrary(item)}
                                            className="w-full flex items-start gap-2 p-2 rounded-lg hover:bg-indigo-50 text-left transition-colors group"
                                          >
                                            <div className="w-7 h-7 rounded bg-indigo-50 text-indigo-600 flex items-center justify-center flex-shrink-0 group-hover:bg-indigo-100">
                                              {BLOCK_ICON[item.type as keyof typeof BLOCK_ICON] || <FileText className="w-4 h-4" />}
                                            </div>
                                            <div className="min-w-0 flex-1">
                                              <div className="text-sm font-medium text-slate-900 group-hover:text-indigo-700">
                                                {item.title}
                                                <span className="ml-2 text-[10px] font-normal text-slate-500 uppercase">
                                                  {item.type.replace(/_/g, " ")}
                                                </span>
                                              </div>
                                              {item.description && (
                                                <div className="text-xs text-slate-500 truncate">
                                                  {item.description}
                                                </div>
                                              )}
                                            </div>
                                            <Plus className="w-4 h-4 text-slate-300 group-hover:text-indigo-600 flex-shrink-0 mt-0.5" />
                                          </button>
                                        </li>
                                      ))}
                                    </ul>
                                  </div>
                                ))}
                              </div>
                            );
                          })()}
                        </div>
                      ) : (
                        <BlockForm
                          onSubmit={addBlock}
                          onCancel={() => setShowAddBlock(false)}
                          submitLabel="Add to room"
                          compact
                        />
                      )}
                    </>
                  )}
                </div>
              )}

              {room.blocks.length === 0 ? (
                <div className="p-6 text-sm text-slate-500 text-center">
                  No blocks yet. Click &quot;Add block&quot; to get started.
                </div>
              ) : (
                <ul className="divide-y divide-slate-100">
                  {room.blocks.map((b) => (
                    <li
                      key={b.id}
                      draggable
                      onDragStart={() => handleDragStart(b.id)}
                      onDragOver={(e) => handleDragOver(e, b.id)}
                      onDragEnd={handleDragEnd}
                      onDrop={() => handleDrop(b.id)}
                      className={`px-4 py-3 flex items-center justify-between transition-colors ${
                        dragBlockId === b.id ? "opacity-40" : ""
                      } ${
                        dropTargetId === b.id && dragBlockId !== b.id
                          ? "bg-indigo-50 border-l-4 border-indigo-500 -ml-1"
                          : ""
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0 flex-1">
                        <GripVertical className="w-4 h-4 text-slate-300 cursor-grab active:cursor-grabbing flex-shrink-0" />
                        <div className="w-8 h-8 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center flex-shrink-0">
                          {BLOCK_ICON[b.type] || <FileText className="w-4 h-4" />}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="text-sm font-medium text-slate-900 truncate">
                            {b.title}
                          </div>
                          <div className="text-xs text-slate-500">
                            {b.type.replace(/_/g, " ").toLowerCase()}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-3 flex-shrink-0 ml-4">
                        <div className="flex items-center gap-1 text-xs text-slate-500">
                          <Eye className="w-3.5 h-3.5" />
                          <span className="font-semibold">
                            {blockViews.get(b.id) || 0}
                          </span>
                        </div>
                        <button
                          onClick={() => deleteBlock(b.id)}
                          className="p-1.5 rounded text-slate-400 hover:text-red-600 hover:bg-red-50"
                          title="Delete block"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>

          {/* Right: activity timeline */}
          <div className="space-y-6">
            <section className="bg-white border border-slate-200 rounded-xl">
              <div className="flex items-center justify-between p-4 border-b border-slate-100">
                <h2 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
                  <Activity className="w-4 h-4 text-slate-500" />
                  Activity
                </h2>
                <span className="text-xs text-slate-500">
                  {room._count.events} total
                </span>
              </div>
              {room.recentEvents.length === 0 ? (
                <div className="p-6 text-sm text-slate-500 text-center">
                  No activity yet.
                </div>
              ) : (
                <ul className="divide-y divide-slate-100 max-h-[600px] overflow-y-auto">
                  {room.recentEvents.map((ev) => (
                    <li key={ev.id} className="px-4 py-3">
                      <div className="text-sm text-slate-900">
                        {EVENT_LABELS[ev.type] || ev.type}
                      </div>
                      <div className="text-xs text-slate-500 flex items-center gap-1 mt-0.5">
                        <Clock className="w-3 h-3" />
                        {format(new Date(ev.createdAt), "d MMM HH:mm")}
                        {ev.visitor && (
                          <>
                            {" · "}
                            {ev.visitor.name || ev.visitor.email || "anon"}
                          </>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        </div>
      </div>
    </div>
  );
}
