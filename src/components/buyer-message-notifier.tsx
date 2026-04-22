"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSession } from "next-auth/react";
import { Bell, MessageSquare, X } from "lucide-react";

interface BuyerMessage {
  id: string;
  body: string;
  createdAt: string;
  visitor: {
    name: string | null;
    email: string | null;
    jobTitle: string | null;
  } | null;
  room: {
    id: string;
    slug: string;
    title: string;
    company: { name: string | null } | null;
  } | null;
}

interface Toast {
  key: string;
  message: BuyerMessage;
}

const POLL_MS = 8000;

/**
 * Real-time notifier for buyer questions. Polls every 8s, fires a toast +
 * browser notification whenever an unread buyer message appears that we
 * haven't seen before in this session. Also exposes a bell icon with a
 * running unread count and a dropdown of the latest questions.
 */
export default function BuyerMessageNotifier() {
  const { data: session, status } = useSession();
  const pathname = usePathname();

  const isPublicRoom = pathname?.startsWith("/r/");
  const isAuthPage =
    pathname?.startsWith("/login") || pathname?.startsWith("/register");

  const [messages, setMessages] = useState<BuyerMessage[]>([]);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [open, setOpen] = useState(false);
  const seenIdsRef = useRef<Set<string>>(new Set());
  const firstLoadRef = useRef(true);

  const pushToast = useCallback((msg: BuyerMessage) => {
    const key = `${msg.id}-${Date.now()}`;
    setToasts((prev) => [...prev, { key, message: msg }]);
    // No auto-dismiss — toast persists until manually dismissed or clicked.
    // Josh: "it has to be dismissed. I don't want it to pop up and disappear."

    // Also fire a native browser notification so Richard sees it even if
    // he's switched tabs. This is a no-op until he grants permission.
    if (
      typeof window !== "undefined" &&
      "Notification" in window &&
      Notification.permission === "granted"
    ) {
      try {
        const title = `New question from ${msg.visitor?.name || "a buyer"}`;
        const body = msg.body;
        new Notification(title, { body, tag: msg.id });
      } catch {
        /* ignore */
      }
    }
  }, []);

  const dismissToast = useCallback((key: string) => {
    setToasts((prev) => prev.filter((t) => t.key !== key));
  }, []);

  const fetchMessages = useCallback(async () => {
    try {
      const res = await fetch("/api/notifications/buyer-messages", {
        cache: "no-store",
      });
      if (!res.ok) return;
      const data = await res.json();
      const next: BuyerMessage[] = data.messages || [];
      setMessages(next);

      if (firstLoadRef.current) {
        // Seed the seen set without firing toasts on first load — we only
        // want to alert on genuinely new messages going forward.
        next.forEach((m) => seenIdsRef.current.add(m.id));
        firstLoadRef.current = false;
        return;
      }

      next.forEach((m) => {
        if (!seenIdsRef.current.has(m.id)) {
          seenIdsRef.current.add(m.id);
          pushToast(m);
        }
      });
    } catch {
      /* swallow — next poll will retry */
    }
  }, [pushToast]);

  // Ask for browser notification permission once we have a session
  useEffect(() => {
    if (status !== "authenticated") return;
    if (typeof window === "undefined" || !("Notification" in window)) return;
    if (Notification.permission === "default") {
      Notification.requestPermission().catch(() => {
        /* ignore */
      });
    }
  }, [status]);

  // Poll while authenticated and not on a public/auth page
  useEffect(() => {
    if (status !== "authenticated") return;
    if (isPublicRoom || isAuthPage) return;

    fetchMessages();
    const id = setInterval(fetchMessages, POLL_MS);
    return () => clearInterval(id);
  }, [status, isPublicRoom, isAuthPage, fetchMessages]);

  if (status !== "authenticated" || isPublicRoom || isAuthPage || !session) {
    return null;
  }

  const unreadCount = messages.length;

  return (
    <>
      {/* Bell button — fixed top-right so it follows the user everywhere */}
      <div className="fixed top-4 right-4 z-50">
        <button
          onClick={() => setOpen((v) => !v)}
          className="relative flex items-center justify-center w-10 h-10 rounded-full bg-white border border-slate-200 shadow-sm hover:border-slate-300 hover:shadow transition"
          aria-label="Buyer questions"
        >
          <Bell className="w-5 h-5 text-slate-600" />
          {unreadCount > 0 && (
            <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-red-600 text-white text-[10px] font-bold flex items-center justify-center border-2 border-white">
              {unreadCount > 9 ? "9+" : unreadCount}
            </span>
          )}
        </button>

        {open && (
          <div className="absolute right-0 mt-2 w-96 max-h-[70vh] overflow-hidden flex flex-col bg-white border border-slate-200 rounded-xl shadow-xl">
            <div className="p-3 border-b border-slate-100 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <MessageSquare className="w-4 h-4 text-slate-500" />
                <h3 className="text-sm font-semibold text-slate-900">
                  Buyer questions
                </h3>
                {unreadCount > 0 && (
                  <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-red-600 text-white">
                    {unreadCount} unread
                  </span>
                )}
              </div>
              <button
                onClick={() => setOpen(false)}
                className="text-slate-400 hover:text-slate-600"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto">
              {messages.length === 0 ? (
                <div className="p-6 text-center text-xs text-slate-400">
                  No unread questions. You&rsquo;re all caught up.
                </div>
              ) : (
                <ul className="divide-y divide-slate-100">
                  {messages.map((m) => (
                    <li key={m.id}>
                      <Link
                        href={`/sales-rooms/${m.room?.id || ""}`}
                        onClick={() => setOpen(false)}
                        className="block p-3 hover:bg-slate-50 transition"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0 flex-1">
                            <div className="text-xs font-semibold text-slate-900 truncate">
                              {m.visitor?.name || "Anonymous buyer"}
                              {m.visitor?.jobTitle && (
                                <span className="font-normal text-slate-500">
                                  {" "}
                                  · {m.visitor.jobTitle}
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-slate-500 truncate">
                              {m.room?.company?.name || m.room?.title}
                            </div>
                            <p className="mt-1 text-xs text-slate-700 line-clamp-3">
                              {m.body}
                            </p>
                          </div>
                          <div className="w-2 h-2 rounded-full bg-red-600 mt-1 flex-shrink-0" />
                        </div>
                        <div className="mt-1 text-[10px] text-slate-400">
                          {new Date(m.createdAt).toLocaleString("en-GB", {
                            hour: "2-digit",
                            minute: "2-digit",
                            day: "2-digit",
                            month: "short",
                          })}
                        </div>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Toast stack — bottom-right, auto-dismiss */}
      <div className="fixed bottom-6 right-6 z-50 flex flex-col gap-3 max-w-sm pointer-events-none">
        {toasts.map((t) => (
          <div
            key={t.key}
            className="pointer-events-auto bg-white border border-indigo-200 rounded-xl shadow-2xl overflow-hidden animate-in slide-in-from-right-5 fade-in"
          >
            <div className="flex items-start gap-3 p-4">
              <div className="w-9 h-9 rounded-full bg-indigo-600 flex items-center justify-center flex-shrink-0">
                <MessageSquare className="w-4 h-4 text-white" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="text-[11px] font-semibold text-indigo-600 uppercase tracking-wide">
                  New buyer question
                </div>
                <div className="text-sm font-semibold text-slate-900 truncate mt-0.5">
                  {t.message.visitor?.name || "Anonymous"}
                  {t.message.room?.company?.name && (
                    <span className="font-normal text-slate-500">
                      {" · "}
                      {t.message.room.company.name}
                    </span>
                  )}
                </div>
                <p className="mt-1 text-xs text-slate-700 line-clamp-3">
                  {t.message.body}
                </p>
                <Link
                  href={`/sales-rooms/${t.message.room?.id || ""}`}
                  onClick={() => dismissToast(t.key)}
                  className="inline-flex items-center gap-1 mt-2 text-xs font-semibold text-indigo-600 hover:text-indigo-700"
                >
                  Reply now →
                </Link>
              </div>
              <button
                onClick={() => dismissToast(t.key)}
                className="text-slate-400 hover:text-slate-600 flex-shrink-0"
                aria-label="Dismiss"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </>
  );
}
