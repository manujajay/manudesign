import "@tanstack/react-start";
import { createFileRoute } from "@tanstack/react-router";
import { convertToModelMessages, streamText, tool, stepCountIs, type UIMessage } from "ai";
import { z } from "zod";
import { createLovableAiGatewayProvider } from "@/lib/ai-gateway";
import { runSlideGeneration, SlideInputSchema, COMPOSE_TEMPLATES } from "@/lib/generate.core";
import { ASPECT_DIM, composeFromImageUrl, ComposeSchema, ComposeCopySchema } from "@/lib/composers";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";

type ChatRequestBody = {
  messages?: UIMessage[];
  threadId?: string;
};

function getUserSupabase(token: string) {
  return createClient<Database>(
    process.env.SUPABASE_URL!,
    process.env.SUPABASE_PUBLISHABLE_KEY!,
    { global: { headers: { Authorization: `Bearer ${token}` } }, auth: { persistSession: false } },
  );
}

export const Route = createFileRoute("/api/chat")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const authHeader = request.headers.get("authorization") ?? "";
        const token = authHeader.toLowerCase().startsWith("bearer ") ? authHeader.slice(7).trim() : "";
        if (!token) return new Response("Unauthorized", { status: 401 });

        const supabase = getUserSupabase(token);
        const { data: userRes, error: userErr } = await supabase.auth.getUser();
        if (userErr || !userRes.user) return new Response("Unauthorized", { status: 401 });
        const userId = userRes.user.id;

        const body = (await request.json()) as ChatRequestBody;
        if (!Array.isArray(body.messages)) return new Response("Messages required", { status: 400 });
        if (!body.threadId) return new Response("threadId required", { status: 400 });

        // Verify thread belongs to user
        const { data: thread } = await supabase
          .from("chat_threads")
          .select("id,title")
          .eq("id", body.threadId)
          .maybeSingle();
        if (!thread) return new Response("Thread not found", { status: 404 });

        // Persist the latest user message (the last item in messages)
        const lastMsg = body.messages[body.messages.length - 1];
        if (lastMsg?.role === "user") {
          await supabase.from("chat_messages").insert({
            thread_id: body.threadId,
            user_id: userId,
            role: "user",
            ui_message: lastMsg as unknown as Database["public"]["Tables"]["chat_messages"]["Insert"]["ui_message"],
          });

          // Auto-title from first user message if still default
          if (thread.title === "New chat") {
            const text = lastMsg.parts
              ?.map((p) => (p.type === "text" ? p.text : ""))
              .join(" ")
              .trim()
              .slice(0, 80);
            if (text) {
              await supabase.from("chat_threads").update({ title: text }).eq("id", body.threadId);
            }
          }
        }

        const key = process.env.LOVABLE_API_KEY;
        if (!key) return new Response("Missing LOVABLE_API_KEY", { status: 500 });
        const gateway = createLovableAiGatewayProvider(key);
        const model = gateway("google/gemini-2.5-flash");

        const tools = {
          generate_image: tool({
            description:
              "Generate a brand-on-image asset for The AI Internship. Use for any 'make me a slide / post / banner' request. The agent should pick a concise headline (max ~60 chars) and optional accent/sub copy. Returns a composed PNG.",
            inputSchema: z.object({
              prompt: z
                .string()
                .min(5)
                .max(2000)
                .describe(
                  "Vivid cinematic image prompt. Describe scene, mood, lighting, palette. NEVER mention text/words/logos — those are composed separately.",
                ),
              headline: z.string().max(120).describe("Main headline rendered on the image"),
              sub: z.string().max(200).optional().describe("Optional supporting line"),
              accent: z.string().max(80).optional().describe("Optional italic accent word/phrase"),
              aspect: z.enum(["4:5", "1:1", "16:9", "9:16", "3:4"]).default("4:5"),
              role: z.string().max(60).default("Hero").describe("Slide role e.g. Hero, Problem, CTA"),
              template: z.enum(COMPOSE_TEMPLATES).optional().describe("Composer template override"),
              theme: z.enum(["auto", "light", "dark"]).default("auto"),
            }),
            execute: async (args) => {
              const input = SlideInputSchema.parse({
                prompt: args.prompt,
                role: args.role,
                roleDescription: args.role,
                aspect: args.aspect,
                autoCompose: true,
                autoComposeTheme: args.theme,
                renderPng: true,
                bundleZip: false,
                compose: args.template
                  ? {
                      template: args.template,
                      copy: {
                        headline: args.headline,
                        sub: args.sub,
                        accent: args.accent,
                      },
                    }
                  : undefined,
              });
              // If template not provided, inject copy via autoCompose by overriding compose minimally
              const finalInput = args.template
                ? input
                : { ...input, compose: { template: "hero-serif-accent", copy: { headline: args.headline, sub: args.sub, accent: args.accent } } as never };
              const result = await runSlideGeneration(finalInput);
              return {
                jobId: result.jobId,
                imageUrl: result.media,
                composedPng: result.composed?.pngDataUrl ?? null,
                aspect: args.aspect,
                template: result.compose?.template ?? null,
                ms: result.timing.totalMs,
              };
            },
          }),

          recompose_text: tool({
            description:
              "Re-render text/copy on a previously generated image WITHOUT spending AI credits. Use to tweak headline/sub/accent or try a different template on an existing jobId.",
            inputSchema: z.object({
              jobId: z.string().uuid().describe("jobId from a previous generate_image call"),
              headline: z.string().max(120).optional(),
              sub: z.string().max(200).optional(),
              accent: z.string().max(80).optional(),
              template: z.enum(COMPOSE_TEMPLATES).optional(),
            }),
            execute: async (args) => {
              // Reuse via runSlideGeneration with bgImageUrl pulled from job
              const { data: jobRow } = await supabase
                .from("generation_jobs")
                .select("result,input")
                .eq("id", args.jobId)
                .maybeSingle();
              if (!jobRow?.result) return { error: "Job not found" };
              const prev = jobRow.result as {
                media?: string;
                compose?: { template?: string; copy?: Record<string, string> };
                aspect?: string;
              };
              if (!prev.media) return { error: "Job has no image" };
              const aspect = (prev.aspect ?? "4:5") as "4:5" | "1:1" | "16:9" | "9:16" | "3:4";
              const dims = ASPECT_DIM[aspect];
              const compose = ComposeSchema.parse({
                template: args.template ?? prev.compose?.template ?? "hero-serif-accent",
                copy: ComposeCopySchema.parse({
                  ...prev.compose?.copy,
                  ...(args.headline ? { headline: args.headline } : {}),
                  ...(args.sub !== undefined ? { sub: args.sub } : {}),
                  ...(args.accent !== undefined ? { accent: args.accent } : {}),
                }),
              });
              const out = await composeFromImageUrl({
                bgImageUrl: prev.media,
                width: dims.w,
                height: dims.h,
                compose,
                renderPng: true,
              });
              return {
                imageUrl: prev.media,
                composedPng: out.pngDataUrl ?? null,
                template: compose.template,
                reused: true,
              };
            },
          }),

          generate_prompt_variants: tool({
            description:
              "Generate 3–6 distinct creative image-prompt variations from a seed idea. Use when the user is exploring directions before committing to a generation.",
            inputSchema: z.object({
              seed: z.string().min(2).max(500),
              count: z.number().int().min(2).max(6).default(4),
            }),
            execute: async ({ seed, count }) => {
              const system =
                'Return ONLY raw JSON {"variants": ["..."]} with vivid, scroll-stopping image prompts. Vary angle/light/mood. Never mention text/words/logos.';
              const res = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
                method: "POST",
                headers: { "Content-Type": "application/json", "Lovable-API-Key": key },
                body: JSON.stringify({
                  model: "google/gemini-2.5-flash",
                  messages: [
                    { role: "system", content: system },
                    { role: "user", content: `Seed: ${seed}\nCount: ${count}` },
                  ],
                  response_format: { type: "json_object" },
                }),
              });
              if (!res.ok) return { variants: [], error: `Variants failed: ${res.status}` };
              const j = (await res.json()) as { choices?: Array<{ message?: { content?: string } }> };
              try {
                const parsed = JSON.parse(j.choices?.[0]?.message?.content ?? "{}");
                const variants = Array.isArray(parsed.variants)
                  ? parsed.variants.filter((v: unknown): v is string => typeof v === "string")
                  : [];
                return { variants };
              } catch {
                return { variants: [], error: "Malformed JSON" };
              }
            },
          }),
        };

        const result = streamText({
          model,
          system: `You are Manu's creative assistant for The AI Internship brand. You help generate, refine, and iterate on marketing visuals.

Tools available:
- generate_image — make a new branded asset (costs credits, use when committing)
- recompose_text — change copy/template on a prior jobId (FREE, use liberally to iterate)
- generate_prompt_variants — brainstorm prompt directions (cheap, use before generate_image when ambiguous)

Default behavior:
- For exploration, suggest 3-4 variants first, then generate after the user picks
- When iterating on text overlays, ALWAYS use recompose_text on the most recent jobId — never re-generate
- Keep headlines short (max ~8 words), punchy, brand-appropriate
- Never put text/words/logos in the image prompt itself

Be concise and direct. Show, don't tell.`,
          messages: convertToModelMessages(body.messages),
          tools,
          stopWhen: stepCountIs(50),
        });

        return result.toUIMessageStreamResponse({
          originalMessages: body.messages,
          onFinish: async ({ messages }) => {
            // Save only newly added assistant messages (everything after the previous count)
            const newMsgs = messages.slice(body.messages!.length);
            for (const m of newMsgs) {
              if (m.role === "assistant") {
                await supabase.from("chat_messages").insert({
                  thread_id: body.threadId!,
                  user_id: userId,
                  role: "assistant",
                  ui_message: m as unknown as Database["public"]["Tables"]["chat_messages"]["Insert"]["ui_message"],
                });
              }
            }
          },
        });
      },
    },
  },
});
