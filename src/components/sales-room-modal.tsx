"use client";

/**
 * SalesRoomModal
 *
 * Used from the deal detail page. Shows any existing sales rooms for the deal
 * (with their heat status and a copy-link button) and a form to spin up a new
 * room. The create flow supports both:
 *   - picking from the admin-curated resource library, and
 *   - composing fresh inline blocks (text, video, image, doc, rate card, etc.)
 *
 * Inline blocks are staged locally until the user submits; they're sent as
 * part of the POST /api/sales-rooms payload and rendered in the order they
 * were added.
 */

import { useEffect, useState } from "react";
import {
  X,
  Plus,
  Copy,
  Check,
  ExternalLink,
  DoorOpen,
  Loader2,
  Trash2,
  FileText,
  Video,
  Image as ImageIcon,
  DollarSign,
  ScrollText,
  ListChecks,
  Sparkles,
} from "lucide-react";
import BlockForm, { type BlockPayload, type BlockType } from "./block-form";

interface LibraryItem {
  id: string;
  title: string;
  description: string | null;
  type: string;
  category: string;
}

interface ExistingRoom {
  id: string;
  slug: string;
  title: string;
  status: string;
  heatScore: number;
  heatStatus: "cold" | "warm" | "hot";
  lastActivityAt: string | null;
  createdAt: string;
  _count?: { visitors: number; events: number };
}

interface Props {
  dealId: string;
  dealTitle: string;
  companyName?: string | null;
  open: boolean;
  onClose: () => void;
}

export default function SalesRoomModal({
  dealId,
  dealTitle,
  companyName,
  open,
  onClose,
}: Props) {
  const [existing, setExisting] = useState<ExistingRoom[]>([]);
  const [loadingExisting, setLoadingExisting] = useState(false);

  const [library, setLibrary] = useState<LibraryItem[]>([]);
  const [loadingLibrary, setLoadingLibrary] = useState(false);

  const [title, setTitle] = useState("");
  const [subtitle, setSubtitle] = useState("");
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [inlineBlocks, setInlineBlocks] = useState<BlockPayload[]>([]);
  const [showBlockForm, setShowBlockForm] = useState(false);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;

    setError(null);
    setTitle(companyName ? `${companyName} — Sales Room` : `${dealTitle} — Sales Room`);
    setSubtitle("");
    setSelectedIds(new Set());
    setInlineBlocks([]);
    setShowBlockForm(false);

    // Fetch existing rooms for this deal
    setLoadingExisting(true);
    fetch(`/api/sales-rooms?dealId=${dealId}`)
      .then((r) => (r.ok ? r.json() : []))
      .then((rooms) => setExisting(Array.isArray(rooms) ? rooms : []))
      .catch(() => setExisting([]))
      .finally(() => setLoadingExisting(false));

    // Fetch active library items
    setLoadingLibrary(true);
    fetch("/api/resource-library")
      .then((r) => (r.ok ? r.json() : []))
      .then((items) => setLibrary(Array.isArray(items) ? items : []))
      .catch(() => setLibrary([]))
      .finally(() => setLoadingLibrary(false));
  }, [open, dealId, dealTitle, companyName]);

  if (!open) return null;

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleCreate = async () => {
    setCreating(true);
    setError(null);
    try {
      const res = await fetch("/api/sales-rooms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          dealId,
          title: title.trim() || undefined,
          subtitle: subtitle.trim() || undefined,
          libraryItemIds: Array.from(selectedIds),
          blocks: inlineBlocks,
        }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error || "Failed to create room");
      }
      const created = await res.json();
      // Refresh the existing list and clear the form. The POST response
      // doesn't include computed heatStatus (it's a brand new room with
      // score 0), so default to "cold".
      setExisting((prev) => [{ ...created, heatStatus: created.heatStatus || "cold" }, ...prev]);
      setSelectedIds(new Set());
      setInlineBlocks([]);
      setShowBlockForm(false);
      setSubtitle("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create room");
    } finally {
      setCreating(false);
    }
  };

  const addInlineBlock = (block: BlockPayload) => {
    setInlineBlocks((prev) => [...prev, block]);
    setShowBlockForm(false);
  };

  const removeInlineBlock = (idx: number) => {
    setInlineBlocks((prev) => prev.filter((_, i) => i !== idx));
  };

  const blockIcon = (type: BlockType) => {
    switch (type) {
      case "WELCOME":
        return <Sparkles className="w-3.5 h-3.5" />;
      case "VIDEO":
        return <Video className="w-3.5 h-3.5" />;
      case "IMAGE":
        return <ImageIcon className="w-3.5 h-3.5" />;
      case "DOCUMENT":
        return <FileText className="w-3.5 h-3.5" />;
      case "RATE_CARD":
        return <DollarSign className="w-3.5 h-3.5" />;
      case "TRANSCRIPT":
        return <ScrollText className="w-3.5 h-3.5" />;
      case "NEXT_STEPS":
        return <ListChecks className="w-3.5 h-3.5" />;
      default:
        return <FileText className="w-3.5 h-3.5" />;
    }
  };

  const copyLink = async (room: ExistingRoom) => {
    const url = `${window.location.origin}/r/${room.slug}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedId(room.id);
      setTimeout(() => setCopiedId((c) => (c === room.id ? null : c)), 2000);
    } catch {
      // ignore — the user can still click the open link
    }
  };

  const heatBadge = (status: "cold" | "warm" | "hot") => {
    if (status === "hot") return "bg-green-100 text-green-800 border-green-300";
    if (status === "warm") return "bg-amber-100 text-amber-800 border-amber-300";
    return "bg-red-100 text-red-800 border-red-300";
  };

  // Group library by category for easier scanning
  const byCategory: Record<string, LibraryItem[]> = {};
  for (const item of library) {
    const cat = item.category || "OTHER";
    if (!byCategory[cat]) byCategory[cat] = [];
    byCategory[cat].push(item);
  }
  const categories = Object.keys(byCategory).sort();

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/40 overflow-y-auto py-8">
      <div className="bg-white rounded-xl shadow-2xl max-w-3xl w-full mx-4">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-slate-200">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-indigo-100 text-indigo-700 flex items-center justify-center">
              <DoorOpen className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-slate-900">Sales Rooms</h2>
              <p className="text-xs text-slate-500">Branded buyer-facing spaces for this deal</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Existing rooms */}
        <div className="p-6 border-b border-slate-200">
          <h3 className="text-xs font-semibold text-slate-600 uppercase tracking-wide mb-3">
            Existing rooms
          </h3>
          {loadingExisting ? (
            <div className="text-sm text-slate-400 flex items-center gap-2">
              <Loader2 className="w-4 h-4 animate-spin" /> Loading…
            </div>
          ) : existing.length === 0 ? (
            <p className="text-sm text-slate-500">
              No sales rooms yet. Create one below to share a branded space with the buyer.
            </p>
          ) : (
            <ul className="space-y-2">
              {existing.map((room) => (
                <li
                  key={room.id}
                  className="flex items-center justify-between gap-3 p-3 border border-slate-200 rounded-lg hover:border-indigo-300 transition-colors"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 mb-0.5">
                      <span className="text-sm font-semibold text-slate-900 truncate">
                        {room.title}
                      </span>
                      <span
                        className={`text-[10px] font-semibold uppercase tracking-wide px-1.5 py-0.5 rounded border ${heatBadge(
                          room.heatStatus
                        )}`}
                      >
                        {room.heatStatus}
                      </span>
                    </div>
                    <div className="text-xs text-slate-500 flex items-center gap-3">
                      <span>/r/{room.slug}</span>
                      <span>Score {room.heatScore}</span>
                      {room._count && <span>{room._count.visitors} visitors</span>}
                    </div>
                  </div>
                  <button
                    onClick={() => copyLink(room)}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    {copiedId === room.id ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-green-600" /> Copied
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" /> Copy link
                      </>
                    )}
                  </button>
                  <a
                    href={`/r/${room.slug}`}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 text-white text-xs font-medium hover:bg-indigo-700"
                  >
                    <ExternalLink className="w-3.5 h-3.5" /> Open
                  </a>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* New room form */}
        <div className="p-6">
          <h3 className="text-xs font-semibold text-slate-600 uppercase tracking-wide mb-3">
            Create a new room
          </h3>

          <div className="space-y-3 mb-4">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Title</label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                placeholder="e.g. Acme Ltd — Sales Room"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Subtitle (optional)
              </label>
              <input
                type="text"
                value={subtitle}
                onChange={(e) => setSubtitle(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                placeholder="e.g. Everything you need to evaluate Deep Stack"
              />
            </div>
          </div>

          <div className="mb-4">
            <label className="block text-xs font-medium text-slate-600 mb-2">
              Add content from the resource library
            </label>
            {loadingLibrary ? (
              <div className="text-sm text-slate-400 flex items-center gap-2">
                <Loader2 className="w-4 h-4 animate-spin" /> Loading library…
              </div>
            ) : library.length === 0 ? (
              <p className="text-sm text-slate-500 italic">
                No library items yet — an admin can add reusable content in settings. The room
                will still be created with a welcome block.
              </p>
            ) : (
              <div className="max-h-64 overflow-y-auto border border-slate-200 rounded-lg divide-y divide-slate-100">
                {categories.map((cat) => (
                  <div key={cat} className="p-3">
                    <div className="text-[10px] font-semibold text-slate-500 uppercase tracking-wide mb-2">
                      {cat.replace(/_/g, " ")}
                    </div>
                    <ul className="space-y-1.5">
                      {byCategory[cat].map((item) => (
                        <li key={item.id}>
                          <label className="flex items-start gap-2 cursor-pointer group">
                            <input
                              type="checkbox"
                              checked={selectedIds.has(item.id)}
                              onChange={() => toggleSelect(item.id)}
                              className="mt-0.5 w-4 h-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                            />
                            <div className="min-w-0 flex-1">
                              <div className="text-sm font-medium text-slate-800 group-hover:text-indigo-700">
                                {item.title}
                                <span className="ml-2 text-[10px] font-normal text-slate-500">
                                  {item.type}
                                </span>
                              </div>
                              {item.description && (
                                <div className="text-xs text-slate-500 truncate">
                                  {item.description}
                                </div>
                              )}
                            </div>
                          </label>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            )}
            {selectedIds.size > 0 && (
              <p className="mt-2 text-xs text-indigo-700 font-medium">
                {selectedIds.size} item{selectedIds.size === 1 ? "" : "s"} selected
              </p>
            )}
          </div>

          {/* Inline blocks — text, video, image, etc. added on the fly */}
          <div className="mb-4">
            <div className="flex items-center justify-between mb-2">
              <label className="block text-xs font-medium text-slate-600">
                Add custom blocks
              </label>
              {!showBlockForm && (
                <button
                  type="button"
                  onClick={() => setShowBlockForm(true)}
                  className="flex items-center gap-1 text-xs font-medium text-indigo-600 hover:text-indigo-700"
                >
                  <Plus className="w-3.5 h-3.5" /> Add block
                </button>
              )}
            </div>

            {inlineBlocks.length > 0 && (
              <ul className="space-y-1.5 mb-3">
                {inlineBlocks.map((b, idx) => (
                  <li
                    key={idx}
                    className="flex items-center gap-2 p-2 border border-slate-200 rounded-lg bg-slate-50"
                  >
                    <span className="w-6 h-6 rounded bg-indigo-100 text-indigo-700 flex items-center justify-center flex-shrink-0">
                      {blockIcon(b.type)}
                    </span>
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-medium text-slate-900 truncate">
                        {b.title}
                      </div>
                      <div className="text-[10px] text-slate-500 uppercase tracking-wide">
                        {b.type.replace(/_/g, " ")}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => removeInlineBlock(idx)}
                      className="p-1.5 rounded text-slate-400 hover:text-red-600 hover:bg-red-50"
                      title="Remove"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            )}

            {showBlockForm ? (
              <div className="border border-slate-200 rounded-lg p-3 bg-slate-50">
                <BlockForm
                  onSubmit={addInlineBlock}
                  onCancel={() => setShowBlockForm(false)}
                  submitLabel="Add to room"
                  compact
                />
              </div>
            ) : inlineBlocks.length === 0 ? (
              <p className="text-xs text-slate-500 italic">
                No custom blocks yet. Click &quot;Add block&quot; to add a text note, video,
                image, or any other content type.
              </p>
            ) : null}
          </div>

          {error && (
            <div className="mb-3 p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
              {error}
            </div>
          )}

          <div className="flex gap-3">
            <button
              onClick={onClose}
              className="flex-1 px-4 py-2.5 rounded-lg border border-slate-300 text-slate-700 text-sm font-medium hover:bg-slate-50"
            >
              Close
            </button>
            <button
              onClick={handleCreate}
              disabled={creating || !title.trim()}
              className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:bg-indigo-300 disabled:cursor-not-allowed text-white text-sm font-medium"
            >
              {creating ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" /> Creating…
                </>
              ) : (
                <>
                  <Plus className="w-4 h-4" /> Create room
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
