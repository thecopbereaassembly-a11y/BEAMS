"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { SendHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/primitives";
import { cn } from "@/lib/utils";
import { closeConversationAction, sendCounselMessageAction } from "../counselling.actions";
import { MAX_MESSAGE_CHARS, type Speaker } from "../counselling.schema";
import type { ChatMessage } from "../counselling.service";

const POLL_MS = 4000;
const TZ = "Africa/Accra";
const dayKey = (iso: string) => new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(new Date(iso));
const dayLabel = (iso: string) => {
  const key = dayKey(iso);
  if (key === dayKey(new Date().toISOString())) return "Today";
  if (key === dayKey(new Date(Date.now() - 86_400_000).toISOString())) return "Yesterday";
  return new Date(iso).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: TZ });
};
const timeLabel = (iso: string) =>
  new Date(iso).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: TZ });

type Shown = ChatMessage & { pending?: boolean };

function merge(current: Shown[], incoming: ChatMessage[]): Shown[] {
  const seen = new Set(current.filter((m) => !m.pending).map((m) => m.id));
  const fresh = incoming.filter((m) => !seen.has(m.id));
  if (fresh.length === 0) return current;
  const next: Shown[] = [...current.filter((m) => !m.pending), ...fresh, ...current.filter((m) => m.pending)];
  return next.sort(
    (a, b) => (a.pending ? 1 : 0) - (b.pending ? 1 : 0) || a.createdAt.localeCompare(b.createdAt),
  );
}

export function ChatThread({
  conversationId,
  viewer,
  otherName,
  initialMessages,
  initialStatus,
  canSend,
}: {
  conversationId: string;
  viewer: Speaker;
  otherName: string;
  initialMessages: ChatMessage[];
  initialStatus: "open" | "closed";
  canSend: boolean;
}) {
  const router = useRouter();
  const [messages, setMessages] = useState<Shown[]>(initialMessages);
  const [status, setStatus] = useState(initialStatus);
  const [draft, setDraft] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [closing, startClosing] = useTransition();
  const listRef = useRef<HTMLDivElement>(null);
  const stickToBottom = useRef(true);

  const lastConfirmed = messages.filter((m) => !m.pending).at(-1)?.createdAt ?? null;
  const lastRef = useRef(lastConfirmed);
  lastRef.current = lastConfirmed;

  // Keep the newest message in view, unless the reader has scrolled up.
  useLayoutEffect(() => {
    const el = listRef.current;
    if (el && stickToBottom.current) el.scrollTop = el.scrollHeight;
  }, [messages]);

  const poll = useCallback(async () => {
    try {
      const after = lastRef.current ? `?after=${encodeURIComponent(lastRef.current)}` : "";
      const res = await fetch(`/api/counselling/${conversationId}/messages${after}`, { cache: "no-store" });
      if (!res.ok) return;
      const data = (await res.json()) as { messages: ChatMessage[]; status: "open" | "closed" };
      setMessages((cur) => merge(cur, data.messages));
      if (data.status === "closed") setStatus("closed");
    } catch {
      // Offline for a moment — the next tick tries again.
    }
  }, [conversationId]);

  useEffect(() => {
    if (status === "closed") return;
    const tick = () => document.visibilityState === "visible" && poll();
    const id = window.setInterval(tick, POLL_MS);
    document.addEventListener("visibilitychange", tick);
    return () => {
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [poll, status]);

  async function send() {
    const body = draft.trim();
    if (!body || sending) return;
    setError(null);
    setSending(true);
    const tempId = `pending-${Date.now()}`;
    stickToBottom.current = true;
    setMessages((cur) => [...cur, { id: tempId, sender: viewer, body, createdAt: new Date().toISOString(), pending: true }]);
    setDraft("");

    const res = await sendCounselMessageAction(conversationId, body);
    setSending(false);
    if (res.ok) {
      setMessages((cur) => merge(cur.filter((m) => m.id !== tempId), [res.message]));
    } else {
      setMessages((cur) => cur.filter((m) => m.id !== tempId));
      setDraft(body);
      setError(res.error);
    }
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    // Enter sends on a keyboard; on phones Enter is a new line and the button sends.
    const touch = window.matchMedia("(pointer: coarse)").matches;
    if (e.key === "Enter" && !e.shiftKey && !touch && !e.nativeEvent.isComposing) {
      e.preventDefault();
      void send();
    }
  }

  function endConversation() {
    const sure = window.confirm(
      viewer === "member"
        ? "End this conversation? You can still read it, and you can start a new one at any time."
        : "End this conversation? The member can still read it and start a new one.",
    );
    if (!sure) return;
    startClosing(async () => {
      await closeConversationAction(conversationId);
      setStatus("closed");
      router.refresh();
    });
  }

  const open = status === "open";

  return (
    <div className="flex flex-col rounded-lg border bg-card">
      <div
        ref={listRef}
        onScroll={(e) => {
          const el = e.currentTarget;
          stickToBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
        }}
        className="h-[min(60dvh,36rem)] min-h-[18rem] overflow-y-auto p-3 sm:p-4"
        aria-live="polite"
        aria-label="Messages"
      >
        {messages.length === 0 && (
          <p className="py-10 text-center text-sm text-muted-foreground">No messages yet.</p>
        )}
        {messages.map((m, i) => {
          const mine = m.sender === viewer;
          const newDay = i === 0 || dayKey(messages[i - 1]!.createdAt) !== dayKey(m.createdAt);
          return (
            <div key={m.id}>
              {newDay && (
                <p className="my-3 text-center text-xs font-medium text-muted-foreground">{dayLabel(m.createdAt)}</p>
              )}
              <div className={cn("mb-2 flex", mine ? "justify-end" : "justify-start")}>
                <div
                  className={cn(
                    "max-w-[85%] rounded-2xl px-3.5 py-2 text-[15px] leading-relaxed sm:max-w-[75%]",
                    mine ? "rounded-br-md bg-primary text-primary-foreground" : "rounded-bl-md bg-muted",
                    m.pending && "opacity-60",
                  )}
                >
                  <span className="sr-only">{mine ? "You" : otherName}: </span>
                  <p className="whitespace-pre-wrap break-words">{m.body}</p>
                  <p className={cn("mt-0.5 text-right text-[11px]", mine ? "text-primary-foreground/75" : "text-muted-foreground")}>
                    {m.pending ? "Sending…" : timeLabel(m.createdAt)}
                  </p>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <div className="border-t p-3 sm:p-4">
        {error && (
          <div className="mb-3">
            <Alert>{error}</Alert>
          </div>
        )}
        {!open ? (
          <p className="text-center text-sm text-muted-foreground">
            This conversation has ended.
            {viewer === "member" && " You can start a new one from the Counselling page."}
          </p>
        ) : !canSend ? (
          <p className="text-center text-sm text-muted-foreground">
            {otherName} is no longer available as a counsellor. Please choose another counsellor from the Counselling page.
          </p>
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void send();
            }}
            className="flex items-end gap-2"
          >
            <label htmlFor="chat-draft" className="sr-only">
              Message {otherName}
            </label>
            <textarea
              id="chat-draft"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={onKeyDown}
              maxLength={MAX_MESSAGE_CHARS}
              rows={2}
              placeholder={`Message ${otherName}…`}
              className="max-h-40 min-h-11 flex-1 resize-y rounded-md border border-input bg-background px-3 py-2 text-base placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
            <Button type="submit" disabled={sending || !draft.trim()} aria-label="Send" className="h-11 w-11 shrink-0 px-0">
              <SendHorizontal aria-hidden className="h-5 w-5" />
            </Button>
          </form>
        )}

        {open && (
          <div className="mt-3 flex justify-end">
            <button
              type="button"
              onClick={endConversation}
              disabled={closing}
              className="text-xs text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
            >
              {closing ? "Ending…" : "End conversation"}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
