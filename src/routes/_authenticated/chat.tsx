import { createFileRoute, Outlet, Link, useNavigate, useParams } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { listThreads, createThread, deleteThread } from "@/lib/chat-threads.functions";
import { Plus, MessageSquare, Trash2, ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";

export const Route = createFileRoute("/_authenticated/chat")({
  component: ChatLayout,
});

function ChatLayout() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const listFn = useServerFn(listThreads);
  const createFn = useServerFn(createThread);
  const deleteFn = useServerFn(deleteThread);

  const params = useParams({ strict: false }) as { threadId?: string };
  const activeId = params.threadId;

  const { data } = useQuery({
    queryKey: ["chat-threads"],
    queryFn: () => listFn(),
  });

  const createMut = useMutation({
    mutationFn: async () => createFn({ data: {} }),
    onSuccess: async (t) => {
      await qc.invalidateQueries({ queryKey: ["chat-threads"] });
      navigate({ to: "/chat/$threadId", params: { threadId: t.id } });
    },
  });

  const delMut = useMutation({
    mutationFn: async (id: string) => deleteFn({ data: { id } }),
    onSuccess: async (_d, id) => {
      await qc.invalidateQueries({ queryKey: ["chat-threads"] });
      if (id === activeId) navigate({ to: "/chat" });
      toast.success("Conversation deleted");
    },
  });

  return (
    <div className="flex h-screen bg-background text-foreground">
      <aside className="w-64 border-r border-border flex flex-col">
        <div className="p-3 border-b border-border flex items-center gap-2">
          <Link to="/studio" className="text-muted-foreground hover:text-foreground">
            <ArrowLeft className="size-4" />
          </Link>
          <span className="text-sm font-semibold">Chat</span>
        </div>
        <div className="p-2">
          <Button
            onClick={() => createMut.mutate()}
            disabled={createMut.isPending}
            className="w-full justify-start gap-2"
            size="sm"
          >
            <Plus className="size-4" /> New conversation
          </Button>
        </div>
        <div className="flex-1 overflow-y-auto px-2 pb-2 space-y-1">
          {data?.items.map((t) => (
            <div
              key={t.id}
              className={`group flex items-center gap-2 rounded-md px-2 py-1.5 text-sm cursor-pointer ${
                activeId === t.id ? "bg-accent text-accent-foreground" : "hover:bg-accent/50"
              }`}
              onClick={() => navigate({ to: "/chat/$threadId", params: { threadId: t.id } })}
            >
              <MessageSquare className="size-3.5 shrink-0 opacity-60" />
              <span className="flex-1 truncate">{t.title}</span>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  if (confirm("Delete this conversation?")) delMut.mutate(t.id);
                }}
                className="opacity-0 group-hover:opacity-100 text-muted-foreground hover:text-destructive"
                aria-label="Delete conversation"
              >
                <Trash2 className="size-3.5" />
              </button>
            </div>
          ))}
          {data && data.items.length === 0 && (
            <p className="px-2 py-4 text-xs text-muted-foreground">No conversations yet.</p>
          )}
        </div>
      </aside>
      <main className="flex-1 min-w-0 flex flex-col">
        <Outlet />
      </main>
    </div>
  );
}
