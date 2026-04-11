"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import { useParams } from "next/navigation";
import {
  FileText, Play, PoundSterling, Mic, CheckCircle2, ArrowRight,
  Download, Mail, Building2, Sparkles, Image as ImageIcon,
  MessageSquare, Send, Loader2,
} from "lucide-react";

// ─── Conversation message type ──────────────────────────────────────────────

interface ConsoleMessage {
  id: string;
  fromSide: "BUYER" | "SELLER";
  body: string;
  createdAt: string;
  visitor: { id: string; name: string | null; email: string | null; jobTitle: string | null } | null;
  sender: { id: string; name: string } | null;
}

// ─── Types (shape mirrors the public by-slug API response) ──────────────────

type BlockType =
  | "WELCOME"
  | "DOCUMENT"
  | "VIDEO"
  | "IMAGE"
  | "RATE_CARD"
  | "TRANSCRIPT"
  | "NEXT_STEPS"
  | "CUSTOM";

interface Block {
  id: string;
  type: BlockType;
  title: string;
  order: number;
  bodyMarkdown: string | null;
  fileUrl: string | null;
  fileName: string | null;
  fileSizeBytes: number | null;
  videoUrl: string | null;
  videoThumbnail: string | null;
  imageUrl: string | null;
  imageAlt: string | null;
  imageCaption: string | null;
  transcriptText: string | null;
  rateCardJson: unknown;
}

interface MapItem {
  id: string;
  title: string;
  description: string | null;
  ownerSide: "SELLER" | "BUYER";
  dueDate: string | null;
  isDone: boolean;
  order: number;
}

interface PublicRoom {
  id: string;
  slug: string;
  title: string;
  subtitle: string | null;
  company: { id: string; name: string } | null;
  owner: { id: string; name: string; email: string } | null;
  blocks: Block[];
  mapItems: MapItem[];
}

// ─── Local cookie helpers for the soft email gate ────────────────────────────

const ANON_COOKIE = "dcrm_sr_anon";

function readOrCreateAnonKey(): string {
  if (typeof document === "undefined") return "";
  const match = document.cookie
    .split("; ")
    .find((c) => c.startsWith(`${ANON_COOKIE}=`));
  if (match) return match.split("=")[1];
  const key = `sr_${Math.random().toString(36).slice(2)}_${Date.now().toString(36)}`;
  // 1-year cookie; SameSite=Lax so forwarded links still work
  document.cookie = `${ANON_COOKIE}=${key}; path=/; max-age=31536000; SameSite=Lax`;
  return key;
}

const VISITOR_COOKIE_PREFIX = "dcrm_sr_visitor_";

function readStoredVisitorId(roomId: string): string | null {
  if (typeof document === "undefined") return null;
  const match = document.cookie
    .split("; ")
    .find((c) => c.startsWith(`${VISITOR_COOKIE_PREFIX}${roomId}=`));
  return match ? match.split("=")[1] : null;
}

function storeVisitorId(roomId: string, visitorId: string) {
  document.cookie = `${VISITOR_COOKIE_PREFIX}${roomId}=${visitorId}; path=/; max-age=31536000; SameSite=Lax`;
}

// ─── Rate card helper — payload is a loose JSON shape, keep permissive ──────

interface RateCardRow {
  item?: string;
  description?: string;
  price?: string | number;
  unit?: string;
}

function parseRateCard(raw: unknown): RateCardRow[] {
  if (!raw) return [];
  if (Array.isArray(raw)) return raw as RateCardRow[];
  if (typeof raw === "object" && raw !== null && "rows" in raw) {
    const rows = (raw as { rows?: unknown }).rows;
    if (Array.isArray(rows)) return rows as RateCardRow[];
  }
  return [];
}

// ─── Video embed resolver ────────────────────────────────────────────────────

function videoEmbedSrc(url: string | null): string | null {
  if (!url) return null;
  // YouTube
  const yt = url.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/)([\w-]+)/);
  if (yt) return `https://www.youtube.com/embed/${yt[1]}`;
  // Loom
  const loom = url.match(/loom\.com\/share\/([\w-]+)/);
  if (loom) return `https://www.loom.com/embed/${loom[1]}`;
  // Vimeo
  const vim = url.match(/vimeo\.com\/(\d+)/);
  if (vim) return `https://player.vimeo.com/video/${vim[1]}`;
  return url;
}

// ─── Main page ──────────────────────────────────────────────────────────────

export default function PublicRoomPage() {
  const params = useParams();
  const slug = params.slug as string;

  const [room, setRoom] = useState<PublicRoom | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [visitorId, setVisitorId] = useState<string | null>(null);
  const [showGate, setShowGate] = useState(false);
  const [gateEmail, setGateEmail] = useState("");
  const [gateName, setGateName] = useState("");
  const [gateJobTitle, setGateJobTitle] = useState("");
  const [gateSubmitting, setGateSubmitting] = useState(false);

  // Prevent duplicate BLOCK_VIEWED events for the same block
  const viewedBlocks = useRef<Set<string>>(new Set());

  // Conversation console state
  const [messages, setMessages] = useState<ConsoleMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [messagesLoading, setMessagesLoading] = useState(false);

  // ─── Load room ──────────────────────────────────────────────────────────

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(`/api/sales-rooms/by-slug/${slug}`);
        if (!res.ok) {
          if (res.status === 404) throw new Error("Room not found");
          if (res.status === 410) throw new Error("This room has been archived");
          throw new Error("Failed to load room");
        }
        const data: PublicRoom = await res.json();
        if (!cancelled) setRoom(data);
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : "Failed to load room");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [slug]);

  // ─── Register visitor + log ROOM_OPENED once the room loads ─────────────

  const logEvent = useCallback(
    async (
      roomId: string,
      type: string,
      extra?: { blockId?: string; payload?: unknown; visitorId?: string | null }
    ) => {
      try {
        await fetch(`/api/sales-rooms/${roomId}/events`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            type,
            visitorId: extra?.visitorId ?? visitorId,
            blockId: extra?.blockId,
            payload: extra?.payload,
          }),
        });
      } catch {
        // swallow — events are fire-and-forget
      }
    },
    [visitorId]
  );

  useEffect(() => {
    if (!room) return;
    const anonKey = readOrCreateAnonKey();
    const stored = readStoredVisitorId(room.id);

    (async () => {
      try {
        const res = await fetch(`/api/sales-rooms/${room.id}/visitors`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ anonymousKey: anonKey }),
        });
        if (res.ok) {
          const v = await res.json();
          setVisitorId(v.id);
          storeVisitorId(room.id, v.id);
          // Log the initial open event
          await logEvent(room.id, "ROOM_OPENED", { visitorId: v.id });

          // Soft gate — only prompt if we don't yet have an email for this visitor
          if (!v.email && !stored) {
            setShowGate(true);
          }
        }
      } catch {
        // silent — buyer can still read the room
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [room]);

  // ─── Gate submit ────────────────────────────────────────────────────────

  const submitGate = async () => {
    if (!room || !gateEmail.trim()) return;
    setGateSubmitting(true);
    try {
      const anonKey = readOrCreateAnonKey();
      const res = await fetch(`/api/sales-rooms/${room.id}/visitors`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          anonymousKey: anonKey,
          email: gateEmail.trim(),
          name: gateName.trim() || undefined,
          jobTitle: gateJobTitle.trim() || undefined,
        }),
      });
      if (res.ok) {
        const v = await res.json();
        setVisitorId(v.id);
        storeVisitorId(room.id, v.id);
        await logEvent(room.id, "VISITOR_IDENTIFIED", { visitorId: v.id });
      }
    } finally {
      setGateSubmitting(false);
      setShowGate(false);
    }
  };

  // ─── Conversation console ──────────────────────────────────────────────

  const fetchMessages = useCallback(async () => {
    if (!room) return;
    setMessagesLoading(true);
    try {
      const res = await fetch(`/api/sales-rooms/by-slug/${room.slug}/messages`);
      if (res.ok) {
        const data = await res.json();
        setMessages(Array.isArray(data) ? data : []);
      }
    } finally {
      setMessagesLoading(false);
    }
  }, [room]);

  useEffect(() => {
    if (!room || !visitorId) return;
    fetchMessages();
    // Mark seller messages as read — the buyer is looking at the thread now.
    fetch(`/api/sales-rooms/by-slug/${room.slug}/messages`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ visitorId }),
    }).catch(() => {});
    // Light poll every 15s so the buyer sees seller replies without refresh
    const t = setInterval(fetchMessages, 15000);
    return () => clearInterval(t);
  }, [room, visitorId, fetchMessages]);

  const sendMessage = async () => {
    if (!room || !visitorId || !draft.trim() || sending) return;
    setSending(true);
    try {
      const res = await fetch(`/api/sales-rooms/by-slug/${room.slug}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ visitorId, body: draft.trim() }),
      });
      if (res.status === 403) {
        // No email on the visitor — re-open the soft gate
        setShowGate(true);
        return;
      }
      if (!res.ok) throw new Error("Failed to send");
      const msg = await res.json();
      setMessages((prev) => [...prev, msg]);
      setDraft("");
    } catch {
      // swallow — buyer can retry
    } finally {
      setSending(false);
    }
  };

  // ─── Block-view tracking via IntersectionObserver ──────────────────────

  useEffect(() => {
    if (!room || !visitorId) return;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            const blockId = entry.target.getAttribute("data-block-id");
            if (blockId && !viewedBlocks.current.has(blockId)) {
              viewedBlocks.current.add(blockId);
              logEvent(room.id, "BLOCK_VIEWED", { blockId });
            }
          }
        }
      },
      { threshold: 0.4 }
    );

    document
      .querySelectorAll<HTMLElement>("[data-block-id]")
      .forEach((el) => observer.observe(el));

    return () => observer.disconnect();
  }, [room, visitorId, logEvent]);

  // ─── Render ─────────────────────────────────────────────────────────────

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="text-slate-500 text-sm">Loading your room…</div>
      </div>
    );
  }

  if (error || !room) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 px-6">
        <div className="max-w-md text-center">
          <div className="w-12 h-12 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <span className="text-red-600 text-xl">!</span>
          </div>
          <h1 className="text-xl font-bold text-slate-900 mb-2">Can&rsquo;t open this room</h1>
          <p className="text-sm text-slate-600">{error || "Something went wrong"}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Soft email gate */}
      {showGate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-6">
            <div className="flex items-center gap-2 mb-1">
              <Sparkles className="w-5 h-5 text-indigo-600" />
              <h3 className="text-lg font-bold text-slate-900">Welcome to your deal room</h3>
            </div>
            <p className="text-sm text-slate-600 mb-4">
              Tell us who you are so we can personalise things and keep you in the loop. You can skip this if you&rsquo;d rather not.
            </p>
            <div className="space-y-3">
              <input
                type="email"
                placeholder="Work email"
                value={gateEmail}
                onChange={(e) => setGateEmail(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
              <input
                type="text"
                placeholder="Your name"
                value={gateName}
                onChange={(e) => setGateName(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
              <input
                type="text"
                placeholder="Job title (optional)"
                value={gateJobTitle}
                onChange={(e) => setGateJobTitle(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
            <div className="flex items-center justify-between gap-3 mt-5">
              <button
                onClick={() => setShowGate(false)}
                className="px-4 py-2 rounded-lg text-sm text-slate-600 hover:text-slate-900"
              >
                Skip for now
              </button>
              <button
                onClick={submitGate}
                disabled={gateSubmitting || !gateEmail.trim()}
                className="px-5 py-2 rounded-lg bg-indigo-600 text-white text-sm font-semibold hover:bg-indigo-700 disabled:opacity-50"
              >
                Continue
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Branded header */}
      <header className="bg-white border-b border-slate-200">
        <div className="max-w-6xl mx-auto px-6 py-8">
          <div className="flex items-center gap-2 text-indigo-600 text-sm font-medium mb-2">
            <div className="w-7 h-7 bg-indigo-600 rounded-lg flex items-center justify-center text-white font-bold text-sm">
              D
            </div>
            <span>Deep CRM • Shared deal room</span>
          </div>
          <h1 className="text-3xl font-bold text-slate-900">{room.title}</h1>
          {room.subtitle && (
            <p className="mt-2 text-slate-600">{room.subtitle}</p>
          )}
          {room.company && (
            <div className="mt-3 flex items-center gap-2 text-sm text-slate-500">
              <Building2 className="w-4 h-4" />
              <span>{room.company.name}</span>
            </div>
          )}
          {room.owner && (
            <div className="mt-1 flex items-center gap-2 text-sm text-slate-500">
              <Mail className="w-4 h-4" />
              <span>
                Your contact: <strong className="text-slate-700">{room.owner.name}</strong> · {room.owner.email}
              </span>
            </div>
          )}
        </div>
      </header>

      {/* Main content grid: blocks on the left, conversation console on the right */}
      <div className="max-w-6xl mx-auto px-6 py-8 grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_340px] gap-6 items-start">
      <main className="space-y-6 min-w-0">
        {room.blocks.map((block) => (
          <BlockCard
            key={block.id}
            block={block}
            roomId={room.id}
            onInteraction={(type, extra) => logEvent(room.id, type, extra)}
          />
        ))}

        {/* Mutual action plan */}
        {room.mapItems.length > 0 && (
          <section
            data-block-id="__map__"
            className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm"
          >
            <div className="flex items-center gap-2 mb-1">
              <CheckCircle2 className="w-5 h-5 text-indigo-600" />
              <h2 className="text-xl font-bold text-slate-900">Next steps together</h2>
            </div>
            <p className="text-sm text-slate-500 mb-4">
              A shared plan for what comes next.
            </p>
            <ul className="space-y-3">
              {room.mapItems.map((item) => (
                <li
                  key={item.id}
                  className={`flex items-start gap-3 p-3 rounded-lg border ${
                    item.isDone ? "bg-green-50 border-green-200" : "bg-slate-50 border-slate-200"
                  }`}
                >
                  <div
                    className={`w-5 h-5 rounded-full border-2 mt-0.5 flex-shrink-0 ${
                      item.isDone
                        ? "bg-green-500 border-green-500"
                        : "bg-white border-slate-300"
                    }`}
                  >
                    {item.isDone && <CheckCircle2 className="w-4 h-4 text-white" />}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className={`font-medium ${item.isDone ? "line-through text-slate-500" : "text-slate-900"}`}>
                        {item.title}
                      </span>
                      <span
                        className={`text-[10px] uppercase font-semibold px-1.5 py-0.5 rounded ${
                          item.ownerSide === "BUYER"
                            ? "bg-indigo-100 text-indigo-700"
                            : "bg-slate-200 text-slate-700"
                        }`}
                      >
                        {item.ownerSide === "BUYER" ? "You" : "Us"}
                      </span>
                    </div>
                    {item.description && (
                      <p className="text-sm text-slate-600 mt-1">{item.description}</p>
                    )}
                    {item.dueDate && (
                      <p className="text-xs text-slate-500 mt-1">
                        Due {new Date(item.dueDate).toLocaleDateString("en-GB")}
                      </p>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </section>
        )}
      </main>

      {/* Conversation console — right-side rail */}
      <aside className="lg:sticky lg:top-6">
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm flex flex-col h-[600px] overflow-hidden">
          <div className="flex items-center gap-2 px-4 py-3 border-b border-slate-200 bg-slate-50">
            <MessageSquare className="w-4 h-4 text-indigo-600" />
            <h3 className="text-sm font-semibold text-slate-900">Ask a question</h3>
            {room.owner && (
              <span className="ml-auto text-[10px] text-slate-500 truncate">
                {room.owner.name}
              </span>
            )}
          </div>

          <div className="flex-1 overflow-y-auto px-4 py-3 space-y-3 bg-slate-50/40">
            {messagesLoading && messages.length === 0 ? (
              <div className="text-xs text-slate-400 flex items-center gap-2 justify-center py-8">
                <Loader2 className="w-3.5 h-3.5 animate-spin" /> Loading…
              </div>
            ) : messages.length === 0 ? (
              <div className="text-center py-8 px-3">
                <MessageSquare className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                <p className="text-xs text-slate-500">
                  No messages yet. Ask {room.owner?.name || "your contact"} anything
                  about this proposal and they&rsquo;ll reply here.
                </p>
              </div>
            ) : (
              messages.map((m) => {
                const isBuyer = m.fromSide === "BUYER";
                return (
                  <div
                    key={m.id}
                    className={`flex ${isBuyer ? "justify-end" : "justify-start"}`}
                  >
                    <div
                      className={`max-w-[85%] rounded-2xl px-3 py-2 text-sm ${
                        isBuyer
                          ? "bg-indigo-600 text-white rounded-br-sm"
                          : "bg-white border border-slate-200 text-slate-800 rounded-bl-sm"
                      }`}
                    >
                      {!isBuyer && m.sender && (
                        <div className="text-[10px] font-semibold text-indigo-600 mb-0.5">
                          {m.sender.name}
                        </div>
                      )}
                      <div className="whitespace-pre-wrap">{m.body}</div>
                      <div
                        className={`text-[10px] mt-1 ${
                          isBuyer ? "text-indigo-200" : "text-slate-400"
                        }`}
                      >
                        {new Date(m.createdAt).toLocaleTimeString("en-GB", {
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          <div className="border-t border-slate-200 p-3 bg-white">
            <div className="flex items-end gap-2">
              <textarea
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    sendMessage();
                  }
                }}
                placeholder={
                  visitorId
                    ? "Type your question…"
                    : "Enter your email above first"
                }
                disabled={!visitorId || sending}
                rows={2}
                className="flex-1 resize-none px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 disabled:bg-slate-50 disabled:text-slate-400"
              />
              <button
                onClick={sendMessage}
                disabled={!visitorId || !draft.trim() || sending}
                className="flex-shrink-0 w-9 h-9 rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-200 disabled:text-slate-400 text-white flex items-center justify-center"
                aria-label="Send"
              >
                {sending ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Send className="w-4 h-4" />
                )}
              </button>
            </div>
            <p className="text-[10px] text-slate-400 mt-1.5">
              Press Enter to send · Shift+Enter for a new line
            </p>
          </div>
        </div>
      </aside>
      </div>

      <footer className="max-w-6xl mx-auto px-6 py-8 text-center text-xs text-slate-400">
        Powered by Deep CRM
      </footer>
    </div>
  );
}

// ─── Individual block renderer ───────────────────────────────────────────────

function BlockCard({
  block,
  onInteraction,
}: {
  block: Block;
  roomId: string;
  onInteraction: (
    type: string,
    extra?: { blockId?: string; payload?: unknown }
  ) => void;
}) {
  const icon = {
    WELCOME: <Sparkles className="w-5 h-5 text-indigo-600" />,
    DOCUMENT: <FileText className="w-5 h-5 text-indigo-600" />,
    VIDEO: <Play className="w-5 h-5 text-indigo-600" />,
    IMAGE: <ImageIcon className="w-5 h-5 text-indigo-600" />,
    RATE_CARD: <PoundSterling className="w-5 h-5 text-indigo-600" />,
    TRANSCRIPT: <Mic className="w-5 h-5 text-indigo-600" />,
    NEXT_STEPS: <ArrowRight className="w-5 h-5 text-indigo-600" />,
    CUSTOM: <Sparkles className="w-5 h-5 text-indigo-600" />,
  }[block.type];

  return (
    <section
      data-block-id={block.id}
      className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm"
    >
      <div className="flex items-center gap-2 mb-3">
        {icon}
        <h2 className="text-xl font-bold text-slate-900">{block.title}</h2>
      </div>

      {block.type === "WELCOME" && block.bodyMarkdown && (
        <p className="text-slate-700 whitespace-pre-wrap">{block.bodyMarkdown}</p>
      )}

      {block.type === "CUSTOM" && block.bodyMarkdown && (
        <p className="text-slate-700 whitespace-pre-wrap">{block.bodyMarkdown}</p>
      )}

      {block.type === "NEXT_STEPS" && block.bodyMarkdown && (
        <p className="text-slate-700 whitespace-pre-wrap">{block.bodyMarkdown}</p>
      )}

      {block.type === "DOCUMENT" && block.fileUrl && (
        <a
          href={block.fileUrl}
          target="_blank"
          rel="noreferrer"
          onClick={() => onInteraction("DOC_DOWNLOADED", { blockId: block.id })}
          className="flex items-center gap-3 p-4 rounded-xl border-2 border-dashed border-slate-200 hover:border-indigo-400 hover:bg-indigo-50 transition-colors"
        >
          <div className="w-10 h-10 bg-indigo-100 rounded-lg flex items-center justify-center">
            <FileText className="w-5 h-5 text-indigo-600" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="font-medium text-slate-900 truncate">
              {block.fileName || "Open document"}
            </p>
            {block.fileSizeBytes != null && (
              <p className="text-xs text-slate-500">
                {(block.fileSizeBytes / 1024).toFixed(0)} KB
              </p>
            )}
          </div>
          <Download className="w-5 h-5 text-slate-400 flex-shrink-0" />
        </a>
      )}

      {block.type === "IMAGE" && block.imageUrl && (
        <figure className="rounded-xl overflow-hidden border border-slate-200 bg-slate-50">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={block.imageUrl}
            alt={block.imageAlt || block.title}
            className="w-full h-auto max-h-[600px] object-contain mx-auto"
          />
          {block.imageCaption && (
            <figcaption className="text-xs text-slate-500 text-center py-2 px-3 border-t border-slate-200 bg-white">
              {block.imageCaption}
            </figcaption>
          )}
        </figure>
      )}

      {block.type === "VIDEO" && block.videoUrl && (
        <div
          className="aspect-video rounded-xl overflow-hidden bg-slate-900"
          onClick={() => onInteraction("VIDEO_STARTED", { blockId: block.id })}
        >
          <iframe
            src={videoEmbedSrc(block.videoUrl) ?? undefined}
            className="w-full h-full"
            allow="accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
          />
        </div>
      )}

      {block.type === "RATE_CARD" && (
        <RateCardTable
          rows={parseRateCard(block.rateCardJson)}
          onView={() => onInteraction("RATE_CARD_VIEWED", { blockId: block.id })}
        />
      )}

      {block.type === "TRANSCRIPT" && block.transcriptText && (
        <TranscriptView
          text={block.transcriptText}
          onView={() => onInteraction("TRANSCRIPT_VIEWED", { blockId: block.id })}
        />
      )}
    </section>
  );
}

function RateCardTable({
  rows,
  onView,
}: {
  rows: RateCardRow[];
  onView: () => void;
}) {
  useEffect(() => {
    onView();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (rows.length === 0) {
    return <p className="text-sm text-slate-500">Rate card coming soon.</p>;
  }

  return (
    <div className="overflow-hidden border border-slate-200 rounded-xl">
      <table className="w-full text-sm">
        <thead className="bg-slate-50">
          <tr>
            <th className="text-left px-4 py-2 font-semibold text-slate-700">Item</th>
            <th className="text-left px-4 py-2 font-semibold text-slate-700">Description</th>
            <th className="text-right px-4 py-2 font-semibold text-slate-700">Price</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-200">
          {rows.map((r, i) => (
            <tr key={i}>
              <td className="px-4 py-3 text-slate-900 font-medium">{r.item || "—"}</td>
              <td className="px-4 py-3 text-slate-600">{r.description || ""}</td>
              <td className="px-4 py-3 text-right text-slate-900 tabular-nums font-semibold">
                {r.price != null ? `£${r.price}` : ""}
                {r.unit ? ` / ${r.unit}` : ""}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function TranscriptView({
  text,
  onView,
}: {
  text: string;
  onView: () => void;
}) {
  const [expanded, setExpanded] = useState(false);
  useEffect(() => {
    onView();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const preview = text.length > 600 && !expanded ? text.slice(0, 600) + "…" : text;
  return (
    <div>
      <p className="text-sm text-slate-700 whitespace-pre-wrap leading-relaxed">
        {preview}
      </p>
      {text.length > 600 && (
        <button
          onClick={() => setExpanded((v) => !v)}
          className="mt-3 text-sm font-medium text-indigo-600 hover:text-indigo-700"
        >
          {expanded ? "Show less" : "Show full transcript"}
        </button>
      )}
    </div>
  );
}
