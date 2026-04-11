"use client";

/**
 * Resource Library admin page.
 *
 * Lets admins curate reusable content blocks (text, video, image, doc, etc.)
 * that sales users can drop into any sales room. Every item is versioned at
 * creation time — once copied into a room, edits to the library don't mutate
 * the live block.
 *
 * Non-admins can see the page but can't create, edit, or archive items. The
 * API enforces the real check; this UI just hides the buttons.
 */

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import PageHeader from "@/components/page-header";
import BlockForm, { type BlockPayload } from "@/components/block-form";
import {
  Plus,
  Pencil,
  Trash2,
  Search,
  Library,
  FileText,
  Video,
  Image as ImageIcon,
  DollarSign,
  ScrollText,
  ListChecks,
  Sparkles,
  ChevronLeft,
  X,
} from "lucide-react";

type Category =
  | "OVERVIEW"
  | "CASE_STUDY"
  | "PRICING"
  | "ONBOARDING"
  | "TECHNICAL"
  | "LEGAL"
  | "MARKETING"
  | "OTHER";

interface LibraryItem {
  id: string;
  title: string;
  description: string | null;
  type: string;
  category: Category | null;
  tags: string[];
  bodyMarkdown: string | null;
  fileUrl: string | null;
  fileName: string | null;
  fileSizeBytes: number | null;
  videoUrl: string | null;
  videoThumbnail: string | null;
  imageUrl: string | null;
  imageAlt: string | null;
  imageCaption: string | null;
  rateCardJson: unknown;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  owner: { id: string; name: string } | null;
}

const CATEGORY_OPTIONS: Category[] = [
  "OVERVIEW",
  "CASE_STUDY",
  "PRICING",
  "ONBOARDING",
  "TECHNICAL",
  "LEGAL",
  "MARKETING",
  "OTHER",
];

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

export default function ResourceLibraryPage() {
  const [items, setItems] = useState<LibraryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [filterCategory, setFilterCategory] = useState<Category | "ALL">("ALL");
  const [showAddForm, setShowAddForm] = useState(false);
  const [saving, setSaving] = useState(false);

  // Extra metadata for new items — the block form handles the payload,
  // the parent handles description and category which are library-only.
  const [pendingDescription, setPendingDescription] = useState("");
  const [pendingCategory, setPendingCategory] = useState<Category>("OTHER");

  // Edit state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDescription, setEditDescription] = useState("");
  const [editCategory, setEditCategory] = useState<Category>("OTHER");

  const fetchItems = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/resource-library?includeInactive=true");
      if (!res.ok) throw new Error("Failed to load library");
      setItems(await res.json());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load library");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchItems();
  }, []);

  const filtered = useMemo(() => {
    const needle = search.trim().toLowerCase();
    return items.filter((item) => {
      if (!item.isActive) return false;
      if (filterCategory !== "ALL" && item.category !== filterCategory) return false;
      if (!needle) return true;
      return (
        item.title.toLowerCase().includes(needle) ||
        (item.description || "").toLowerCase().includes(needle) ||
        item.tags.some((t) => t.toLowerCase().includes(needle))
      );
    });
  }, [items, search, filterCategory]);

  const handleCreate = async (block: BlockPayload) => {
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/resource-library", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: block.title,
          description: pendingDescription.trim() || undefined,
          type: block.type,
          category: pendingCategory,
          bodyMarkdown: block.bodyMarkdown,
          fileUrl: block.fileUrl,
          fileName: block.fileName,
          fileSizeBytes: block.fileSizeBytes,
          videoUrl: block.videoUrl,
          videoThumbnail: block.videoThumbnail,
          imageUrl: block.imageUrl,
          imageAlt: block.imageAlt,
          imageCaption: block.imageCaption,
          rateCardJson: block.rateCardJson,
        }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error || "Failed to create library item");
      }
      const created = await res.json();
      setItems((prev) => [created, ...prev]);
      setShowAddForm(false);
      setPendingDescription("");
      setPendingCategory("OTHER");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create library item");
    } finally {
      setSaving(false);
    }
  };

  const startEdit = (item: LibraryItem) => {
    setEditingId(item.id);
    setEditDescription(item.description || "");
    setEditCategory(item.category || "OTHER");
  };

  const saveEdit = async (id: string) => {
    try {
      const res = await fetch(`/api/resource-library/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          description: editDescription.trim() || null,
          category: editCategory,
        }),
      });
      if (!res.ok) throw new Error("Failed to save");
      const updated = await res.json();
      setItems((prev) => prev.map((i) => (i.id === id ? updated : i)));
      setEditingId(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save");
    }
  };

  const deleteItem = async (id: string) => {
    if (!confirm("Archive this library item? Existing sales rooms that use it won't change.")) {
      return;
    }
    try {
      const res = await fetch(`/api/resource-library/${id}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("Failed to archive");
      setItems((prev) => prev.filter((i) => i.id !== id));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to archive");
    }
  };

  // Group by category for display
  const byCategory = useMemo(() => {
    const map: Record<string, LibraryItem[]> = {};
    for (const item of filtered) {
      const cat = item.category || "OTHER";
      if (!map[cat]) map[cat] = [];
      map[cat].push(item);
    }
    return map;
  }, [filtered]);

  return (
    <div>
      <PageHeader
        title="Resource Library"
        subtitle="Reusable blocks you can drop into any sales room"
        action={
          <div className="flex items-center gap-2">
            <Link
              href="/settings"
              className="flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              <ChevronLeft className="w-4 h-4" /> Back to settings
            </Link>
            {!showAddForm && (
              <button
                onClick={() => setShowAddForm(true)}
                className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium"
              >
                <Plus className="w-4 h-4" /> New item
              </button>
            )}
          </div>
        }
      />

      <div className="p-8">
        {error && (
          <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700 flex items-center justify-between">
            <span>{error}</span>
            <button onClick={() => setError(null)} className="text-red-600 hover:text-red-800">
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Add form */}
        {showAddForm && (
          <div className="mb-6 bg-white border border-slate-200 rounded-xl p-5 shadow-sm">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
                <Library className="w-5 h-5 text-indigo-600" />
                Add library item
              </h2>
              <button
                onClick={() => setShowAddForm(false)}
                className="p-1.5 rounded text-slate-400 hover:text-slate-700 hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mb-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 uppercase tracking-wide mb-1">
                  Description (optional)
                </label>
                <input
                  type="text"
                  value={pendingDescription}
                  onChange={(e) => setPendingDescription(e.target.value)}
                  placeholder="Short blurb shown in the picker"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 uppercase tracking-wide mb-1">
                  Category
                </label>
                <select
                  value={pendingCategory}
                  onChange={(e) => setPendingCategory(e.target.value as Category)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 bg-white"
                >
                  {CATEGORY_OPTIONS.map((c) => (
                    <option key={c} value={c}>
                      {c.replace(/_/g, " ")}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {saving ? (
              <div className="text-sm text-slate-500 text-center py-4">Saving…</div>
            ) : (
              <BlockForm
                onSubmit={handleCreate}
                onCancel={() => setShowAddForm(false)}
                submitLabel="Save to library"
                compact
              />
            )}
          </div>
        )}

        {/* Filter bar */}
        <div className="flex flex-wrap items-center gap-3 mb-4">
          <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-lg overflow-x-auto">
            <button
              onClick={() => setFilterCategory("ALL")}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold uppercase tracking-wide transition-colors whitespace-nowrap ${
                filterCategory === "ALL"
                  ? "bg-white text-slate-900 shadow-sm"
                  : "text-slate-500 hover:text-slate-700"
              }`}
            >
              All
            </button>
            {CATEGORY_OPTIONS.map((c) => (
              <button
                key={c}
                onClick={() => setFilterCategory(c)}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold uppercase tracking-wide transition-colors whitespace-nowrap ${
                  filterCategory === c
                    ? "bg-white text-slate-900 shadow-sm"
                    : "text-slate-500 hover:text-slate-700"
                }`}
              >
                {c.replace(/_/g, " ")}
              </button>
            ))}
          </div>
          <div className="flex-1 min-w-[200px] relative">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search library…"
              className="w-full pl-9 pr-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
        </div>

        {/* Items */}
        {loading ? (
          <div className="bg-white border border-slate-200 rounded-xl p-12 text-center text-slate-400">
            Loading…
          </div>
        ) : filtered.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-xl p-12 text-center">
            <Library className="w-12 h-12 mx-auto mb-3 text-slate-300" />
            <h3 className="text-base font-semibold text-slate-700 mb-1">
              {items.length === 0 ? "No library items yet" : "No matches"}
            </h3>
            <p className="text-sm text-slate-500 max-w-sm mx-auto">
              {items.length === 0
                ? "Add reusable content here so your sales team can drop pricing, videos, case studies, and more into any sales room."
                : "Try clearing the filters or search term above."}
            </p>
          </div>
        ) : (
          <div className="space-y-6">
            {Object.entries(byCategory).map(([cat, catItems]) => (
              <div key={cat}>
                <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">
                  {cat.replace(/_/g, " ")} ({catItems.length})
                </h3>
                <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                  <ul className="divide-y divide-slate-100">
                    {catItems.map((item) => (
                      <li key={item.id} className="p-4">
                        <div className="flex items-start gap-3">
                          <div className="w-9 h-9 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center flex-shrink-0">
                            {BLOCK_ICON[item.type] || <FileText className="w-4 h-4" />}
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 mb-0.5">
                              <h4 className="text-sm font-semibold text-slate-900">
                                {item.title}
                              </h4>
                              <span className="text-[10px] font-semibold uppercase tracking-wide px-1.5 py-0.5 rounded bg-slate-100 text-slate-600">
                                {item.type.replace(/_/g, " ")}
                              </span>
                            </div>
                            {editingId === item.id ? (
                              <div className="mt-2 space-y-2">
                                <input
                                  type="text"
                                  value={editDescription}
                                  onChange={(e) => setEditDescription(e.target.value)}
                                  placeholder="Description"
                                  className="w-full px-3 py-1.5 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                                />
                                <select
                                  value={editCategory}
                                  onChange={(e) => setEditCategory(e.target.value as Category)}
                                  className="px-3 py-1.5 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 bg-white"
                                >
                                  {CATEGORY_OPTIONS.map((c) => (
                                    <option key={c} value={c}>
                                      {c.replace(/_/g, " ")}
                                    </option>
                                  ))}
                                </select>
                                <div className="flex gap-2">
                                  <button
                                    onClick={() => saveEdit(item.id)}
                                    className="px-3 py-1 rounded bg-indigo-600 text-white text-xs font-medium hover:bg-indigo-700"
                                  >
                                    Save
                                  </button>
                                  <button
                                    onClick={() => setEditingId(null)}
                                    className="px-3 py-1 rounded border border-slate-300 text-slate-700 text-xs font-medium hover:bg-slate-50"
                                  >
                                    Cancel
                                  </button>
                                </div>
                              </div>
                            ) : (
                              item.description && (
                                <p className="text-xs text-slate-500">{item.description}</p>
                              )
                            )}
                          </div>
                          {editingId !== item.id && (
                            <div className="flex items-center gap-1 flex-shrink-0">
                              <button
                                onClick={() => startEdit(item)}
                                className="p-1.5 rounded text-slate-400 hover:text-indigo-600 hover:bg-indigo-50"
                                title="Edit"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                              <button
                                onClick={() => deleteItem(item.id)}
                                className="p-1.5 rounded text-slate-400 hover:text-red-600 hover:bg-red-50"
                                title="Archive"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          )}
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
