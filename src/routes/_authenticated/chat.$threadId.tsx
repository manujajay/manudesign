import { createFileRoute } from "@tanstack/react-router";
import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport, type UIMessage } from "ai";
import { useEffect, useMemo, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { getThreadMessages } from "@/lib/chat-threads.functions";
import { supabase } from "@/integrations/supabase/client";
import ReactMarkdown from "react-markdown";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Send, Square, ChevronDown, Sparkles } from "lucide-react";

export const Route = createFileRoute("/_authenticated/chat/$threadId")({
  component: ChatThread,
});

function ChatThread() {
  const { threadId } = Route.useParams();
  const getMessagesFn = useServerFn(getThreadMessages);

  const { data: initial, isLoading } = useQuery({
    queryKey: ["chat-messages", threadId],
    queryFn: () => getMessagesFn({ data: { threadId } }),
  });

  if (isLoading) {
    return <div className="flex-1 flex items-center justify-center text-muted-foreground text-sm">Loading…</div>;
  }

  const initialMessages = initial?.messagesJson ? (JSON.parse(initial.messagesJson) as UIMessage[]) : [];
  return <ChatWindow key={threadId} threadId={threadId} initialMessages={initialMessages} />;
}

function ChatWindow({ threadId, initialMessages }: { threadId: string; initialMessages: UIMessage[] }) {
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
  }, [threadId, status]);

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
    <div className="flex flex-1 flex-col min-h-0">
      <div ref={scrollRef} className="flex-1 overflow-y-auto">
        <div className="mx-auto max-w-3xl px-4 py-6 space-y-6">
          {messages.length === 0 && (
            <div className="text-center text-sm text-muted-foreground py-12">
              <Sparkles className="mx-auto size-6 mb-2 opacity-60" />
              Try: <em>"3 prompt ideas for a problem slide about teams stuck talking about AI"</em>
            </div>
          )}
          {messages.map((m) => (
            <MessageRow key={m.id} message={m} />
          ))}
          {status === "submitted" && (
            <div className="text-sm text-muted-foreground animate-pulse">Thinking…</div>
          )}
          {error && (
            <div className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
              {error.message}
            </div>
          )}
        </div>
      </div>

      <div className="border-t border-border bg-background">
        <div className="mx-auto max-w-3xl p-3">
          <div className="relative flex items-end gap-2 rounded-xl border border-input bg-background p-2">
            <Textarea
              ref={taRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  handleSubmit();
                }
              }}
              placeholder="Ask, brainstorm, generate, or re-text…"
              rows={1}
              className="flex-1 resize-none border-0 bg-transparent px-2 py-1.5 focus-visible:ring-0 focus-visible:ring-offset-0 min-h-[36px] max-h-40"
            />
            {isLoading ? (
              <Button type="button" size="icon" variant="secondary" onClick={() => stop()}>
                <Square className="size-4" />
              </Button>
            ) : (
              <Button type="button" size="icon" onClick={handleSubmit} disabled={!input.trim()}>
                <Send className="size-4" />
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function MessageRow({ message }: { message: UIMessage }) {
  const isUser = message.role === "user";
  return (
    <div className={isUser ? "flex justify-end" : ""}>
      <div
        className={
          isUser
            ? "max-w-[85%] rounded-2xl bg-primary px-4 py-2 text-primary-foreground"
            : "max-w-full text-foreground"
        }
      >
        {message.parts.map((part, i) => {
          if (part.type === "text") {
            return isUser ? (
              <p key={i} className="whitespace-pre-wrap text-sm">{part.text}</p>
            ) : (
              <div key={i} className="prose prose-sm dark:prose-invert max-w-none">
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
  const toolName = part.type.replace(/^tool-/, "");
  const output = part.output as Record<string, unknown> | undefined;
  const composedPng = output && typeof output.composedPng === "string" ? (output.composedPng as string) : null;
  const variants = output && Array.isArray((output as { variants?: unknown }).variants)
    ? ((output as { variants: string[] }).variants)
    : null;

  return (
    <div className="my-3 rounded-lg border border-border bg-card overflow-hidden">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="w-full flex items-center justify-between gap-2 px-3 py-2 text-xs hover:bg-accent/50"
      >
        <span className="flex items-center gap-2">
          <Sparkles className="size-3.5 opacity-60" />
          <span className="font-mono">{toolName}</span>
          <StatusPill state={part.state} />
        </span>
        <ChevronDown className={`size-3.5 transition ${open ? "rotate-180" : ""}`} />
      </button>
      {composedPng && (
        <div className="px-3 pb-3">
          <img src={composedPng} alt="" className="rounded-md max-w-full border border-border" />
        </div>
      )}
      {variants && (
        <ol className="px-3 pb-3 space-y-2 text-sm list-decimal pl-7">
          {variants.map((v, i) => (
            <li key={i} className="text-foreground/90">{v}</li>
          ))}
        </ol>
      )}
      {open && (
        <div className="border-t border-border bg-muted/30 p-3 space-y-2">
          <div>
            <div className="text-[10px] uppercase tracking-wide text-muted-foreground mb-1">Input</div>
            <pre className="text-xs overflow-x-auto bg-background rounded p-2 border border-border">
              {JSON.stringify(part.input, null, 2)}
            </pre>
          </div>
          {part.output !== undefined && (
            <div>
              <div className="text-[10px] uppercase tracking-wide text-muted-foreground mb-1">Output</div>
              <pre className="text-xs overflow-x-auto bg-background rounded p-2 border border-border max-h-60">
                {JSON.stringify(part.output, null, 2)}
              </pre>
            </div>
          )}
          {part.errorText && (
            <p className="text-xs text-destructive">{part.errorText}</p>
          )}
        </div>
      )}
    </div>
  );
}

function StatusPill({ state }: { state?: ToolPartShape["state"] }) {
  if (!state) return null;
  const label =
    state === "input-streaming" ? "preparing"
    : state === "input-available" ? "running"
    : state === "output-available" ? "done"
    : "error";
  const cls =
    state === "output-error"
      ? "bg-destructive/15 text-destructive"
      : state === "output-available"
      ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
      : "bg-muted text-muted-foreground animate-pulse";
  return <span className={`rounded px-1.5 py-0.5 text-[10px] ${cls}`}>{label}</span>;
}
