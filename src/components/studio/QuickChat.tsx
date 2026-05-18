// Free-form chat agent embedded above the Studio.
// Streams to /api/chat with tool-calling (generate_image, recompose_text,
// generate_prompt_variants). Auto-creates a persistent thread on first use,
// stored in localStorage so refreshing keeps the conversation. Click
// "New chat" to wipe and start over. Each chat persists server-side too
// (visible in the /chat thread list).
import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport, type UIMessage } from "ai";
import { useEffect, useMemo, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { createThread, getThreadMessages } from "@/lib/chat-threads.functions";
import { supabase } from "@/integrations/supabase/client";
import ReactMarkdown from "react-markdown";
import { Send, Square, Sparkles, ChevronDown, ChevronUp, Plus, MessageSquare } from "lucide-react";
import { Link } from "@tanstack/react-router";

const STORAGE_KEY = "studio.quickchat.threadId";

export function QuickChat() {
  const [open, setOpen] = useState(true);
  const [threadId, setThreadId] = useState<string | null>(null);
  const [loadedInitial, setLoadedInitial] = useState<UIMessage[] | null>(null);
  const [bootError, setBootError] = useState<string | null>(null);
  const createThreadFn = useServerFn(createThread);
  const getMessagesFn = useServerFn(getThreadMessages);

  // Boot: read or create a thread, load past messages from server.
  useEffect(() => {
    let cancelled = false;
    async function boot() {
      try {
        const existing = typeof window !== "undefined" ? localStorage.getItem(STORAGE_KEY) : null;
        let id = existing;
        if (!id) {
          const t = await createThreadFn({ data: { title: "Studio quick chat" } });
          id = t.id;
          if (typeof window !== "undefined") localStorage.setItem(STORAGE_KEY, id);
        }
        if (cancelled) return;
        setThreadId(id);
        const msgs = await getMessagesFn({ data: { threadId: id } });
        if (cancelled) return;
        setLoadedInitial(JSON.parse(msgs.messagesJson) as UIMessage[]);
      } catch (err) {
        if (!cancelled) setBootError(err instanceof Error ? err.message : "Failed to start chat");
      }
    }
    void boot();
    return () => {
      cancelled = true;
    };
  }, [createThreadFn, getMessagesFn]);

  async function startNewThread() {
    try {
      const t = await createThreadFn({ data: { title: "Studio quick chat" } });
      if (typeof window !== "undefined") localStorage.setItem(STORAGE_KEY, t.id);
      setThreadId(t.id);
      setLoadedInitial([]);
    } catch (err) {
      setBootError(err instanceof Error ? err.message : "Failed to start chat");
    }
  }

  return (
    <section className="border-b border-white/10 bg-gradient-to-b from-[#140e2d] to-[#0d0a1f]">
      <div className="mx-auto max-w-5xl px-4 py-4">
        <header className="flex items-center justify-between gap-2">
          <button
            onClick={() => setOpen((v) => !v)}
            className="flex items-center gap-2 text-left"
          >
            <Sparkles className="size-4 text-[#c4b5fd]" />
            <h2 className="text-sm font-semibold tracking-tight">
              Free chat — generate, recompose, brainstorm
            </h2>
            <span className="text-[10px] uppercase tracking-wider text-white/40">
              no rigid form, just ask
            </span>
            {open ? <ChevronUp className="size-4 opacity-60" /> : <ChevronDown className="size-4 opacity-60" />}
          </button>
          <div className="flex items-center gap-1.5">
            <button
              onClick={startNewThread}
              className="flex items-center gap-1 rounded-md bg-white/10 px-2 py-1 text-xs hover:bg-white/15"
            >
              <Plus className="size-3" /> New
            </button>
            <Link
              to="/chat"
              className="flex items-center gap-1 rounded-md bg-white/10 px-2 py-1 text-xs hover:bg-white/15"
            >
              <MessageSquare className="size-3" /> Open full chat
            </Link>
          </div>
        </header>

        {open && (
          <div className="mt-3">
            {bootError && (
              <p className="rounded-md border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-300">
                {bootError}
              </p>
            )}
            {!threadId || loadedInitial === null ? (
              <p className="py-6 text-center text-xs text-white/40">Loading chat…</p>
            ) : (
              <QuickChatWindow key={threadId} threadId={threadId} initialMessages={loadedInitial} />
            )}
          </div>
        )}
      </div>
    </section>
  );
}

function QuickChatWindow({ threadId, initialMessages }: { threadId: string; initialMessages: UIMessage[] }) {
  const transport = useMemo(
    () =>
      new DefaultChatTransport({
        api: "/api/chat",
        body: { threadId },
        fetch: async (url, init) => {
          const { data } = await supabase.auth.getSession();
          const token = data.session?.access_token;
          const headers = new Headers(init?.headers);
          if (token) headers.set("Authorization", `Bearer ${token}`);
          return fetch(url, { ...init, headers });
        },
      }),
    [threadId],
  );

  const { messages, sendMessage, status, stop, error } = useChat({
    id: threadId,
    messages: initialMessages,
    transport,
  });

  const [input, setInput] = useState("");
  const taRef = useRef<HTMLTextAreaElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    taRef.current?.focus();
  }, [threadId]);
  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages.length, status]);

  const isLoading = status === "submitted" || status === "streaming";
  const handleSubmit = () => {
    const text = input.trim();
    if (!text || isLoading) return;
    setInput("");
    sendMessage({ text });
  };

  return (
    <div className="overflow-hidden rounded-xl border border-white/10 bg-black/30">
      <div ref={scrollRef} className="max-h-[420px] min-h-[160px] overflow-y-auto px-4 py-3">
        {messages.length === 0 ? (
          <div className="py-6 text-center text-xs text-white/50">
            Try: <em className="text-white/70">"3 hero ideas about teams stuck talking about AI, then make the boldest one in 4:5"</em>
          </div>
        ) : (
          <div className="space-y-4">
            {messages.map((m) => (
              <ChatRow key={m.id} message={m} />
            ))}
            {status === "submitted" && (
              <div className="text-xs text-white/50 animate-pulse">Thinking…</div>
            )}
            {error && (
              <div className="rounded-md border border-red-500/30 bg-red-500/10 px-2 py-1.5 text-xs text-red-300">
                {error.message}
              </div>
            )}
          </div>
        )}
      </div>

      <div className="border-t border-white/10 bg-black/40 p-2">
        <div className="flex items-end gap-2">
          <textarea
            ref={taRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                handleSubmit();
              }
            }}
            rows={1}
            placeholder="Ask, brainstorm, generate, recompose — no rigid form."
            className="max-h-32 min-h-[36px] flex-1 resize-none rounded-md bg-white/5 px-3 py-2 text-sm text-white placeholder:text-white/40 focus:outline-none focus:ring-1 focus:ring-[#a78bfa]"
          />
          {isLoading ? (
            <button
              onClick={() => stop()}
              className="rounded-md bg-white/10 p-2 hover:bg-white/15"
              title="Stop"
            >
              <Square className="size-4" />
            </button>
          ) : (
            <button
              onClick={handleSubmit}
              disabled={!input.trim()}
              className="rounded-md bg-[#a78bfa] p-2 text-[#0a0814] disabled:opacity-40"
              title="Send"
            >
              <Send className="size-4" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

function ChatRow({ message }: { message: UIMessage }) {
  const isUser = message.role === "user";
  return (
    <div className={isUser ? "flex justify-end" : ""}>
      <div
        className={
          isUser
            ? "max-w-[85%] rounded-2xl bg-[#a78bfa] px-3 py-2 text-sm text-[#0a0814]"
            : "max-w-full text-sm text-white/90"
        }
      >
        {message.parts.map((part, i) => {
          if (part.type === "text") {
            return isUser ? (
              <p key={i} className="whitespace-pre-wrap">{part.text}</p>
            ) : (
              <div key={i} className="prose prose-sm prose-invert max-w-none">
                <ReactMarkdown>{part.text}</ReactMarkdown>
              </div>
            );
          }
          if (part.type?.startsWith("tool-")) {
            return <ToolPart key={i} part={part as ToolPartShape} />;
          }
          return null;
        })}
      </div>
    </div>
  );
}

type ToolPartShape = {
  type: string;
  state?: "input-streaming" | "input-available" | "output-available" | "output-error";
  input?: unknown;
  output?: unknown;
  errorText?: string;
};

function ToolPart({ part }: { part: ToolPartShape }) {
  const [open, setOpen] = useState(false);
  const name = part.type.replace(/^tool-/, "");
  const output = part.output as Record<string, unknown> | undefined;
  const composedPng = output && typeof output.composedPng === "string" ? (output.composedPng as string) : null;
  const imageUrl = output && typeof output.imageUrl === "string" ? (output.imageUrl as string) : null;
  const variants = output && Array.isArray((output as { variants?: unknown }).variants)
    ? ((output as { variants: string[] }).variants)
    : null;
  const label =
    part.state === "output-error" ? "error"
    : part.state === "output-available" ? "done"
    : part.state ? "running"
    : null;

  return (
    <div className="my-2 overflow-hidden rounded-lg border border-white/10 bg-white/[0.03]">
      <button
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center justify-between gap-2 px-2.5 py-1.5 text-[11px] hover:bg-white/5"
      >
        <span className="flex items-center gap-2">
          <Sparkles className="size-3 opacity-50" />
          <code className="font-mono">{name}</code>
          {label && (
            <span className={`rounded px-1.5 py-0.5 text-[10px] ${
              part.state === "output-error" ? "bg-red-500/20 text-red-300"
              : part.state === "output-available" ? "bg-emerald-500/20 text-emerald-300"
              : "bg-white/10 text-white/60 animate-pulse"
            }`}>{label}</span>
          )}
        </span>
        <ChevronDown className={`size-3 transition ${open ? "rotate-180" : ""}`} />
      </button>
      {composedPng && (
        <div className="px-2 pb-2">
          <img src={composedPng} alt="" className="w-full rounded border border-white/10" />
          {imageUrl && (
            <div className="mt-1 flex flex-wrap gap-1.5 text-[10px]">
              <a href={composedPng} download="composed.png" className="rounded bg-white/10 px-2 py-0.5 hover:bg-white/20">Download PNG</a>
              <Link
                to="/canvas"
                search={{ bg: imageUrl }}
                className="rounded bg-white/10 px-2 py-0.5 hover:bg-white/20"
              >
                Open in Canvas
              </Link>
            </div>
          )}
        </div>
      )}
      {variants && (
        <ol className="space-y-1 px-3 pb-2 pl-7 text-xs list-decimal">
          {variants.map((v, i) => (
            <li key={i} className="text-white/85">{v}</li>
          ))}
        </ol>
      )}
      {open && (
        <div className="space-y-2 border-t border-white/10 bg-black/40 p-2">
          <pre className="overflow-x-auto rounded bg-black/40 p-2 text-[10px]">{JSON.stringify(part.input, null, 2)}</pre>
          {part.output !== undefined && (
            <pre className="max-h-48 overflow-auto rounded bg-black/40 p-2 text-[10px]">{JSON.stringify(part.output, null, 2)}</pre>
          )}
          {part.errorText && <p className="text-xs text-red-300">{part.errorText}</p>}
        </div>
      )}
    </div>
  );
}
