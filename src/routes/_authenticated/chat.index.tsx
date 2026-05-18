import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { createThread } from "@/lib/chat-threads.functions";
import { Button } from "@/components/ui/button";
import { Sparkles } from "lucide-react";

export const Route = createFileRoute("/_authenticated/chat/")({
  component: ChatIndex,
});

function ChatIndex() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const createFn = useServerFn(createThread);
  const createMut = useMutation({
    mutationFn: async () => createFn({ data: {} }),
    onSuccess: async (t) => {
      await qc.invalidateQueries({ queryKey: ["chat-threads"] });
      navigate({ to: "/chat/$threadId", params: { threadId: t.id } });
    },
  });

  return (
    <div className="flex flex-1 items-center justify-center p-8">
      <div className="max-w-md text-center space-y-4">
        <div className="inline-flex size-12 items-center justify-center rounded-full bg-primary/10 text-primary">
          <Sparkles className="size-6" />
        </div>
        <h1 className="text-2xl font-semibold">Free chat mode</h1>
        <p className="text-sm text-muted-foreground">
          Describe what you want. The agent can brainstorm prompt variants, generate images, and
          re-text existing assets without spending credits.
        </p>
        <Button onClick={() => createMut.mutate()} disabled={createMut.isPending} size="lg">
          Start a conversation
        </Button>
      </div>
    </div>
  );
}
