// Persistent job store for API runs. Every /api/public/* generation
// (generate / replicate / carousel / recompose) writes a row here so callers
// can fetch the result later by id without re-running the job.
//
// Worker runtimes don't reliably keep promises alive after the response is
// sent, so today execution is still synchronous within the request. The job
// row gives callers a stable handle for retrieval, sharing, and debugging.
import { supabaseAdmin } from "@/integrations/supabase/client.server";

export type JobKind = "generate" | "carousel" | "replicate" | "recompose";
export type JobStatus = "queued" | "running" | "succeeded" | "failed";

export async function createJob(args: {
  kind: JobKind;
  source: string;
  input: unknown;
}): Promise<string> {
  const { data, error } = await supabaseAdmin
    .from("generation_jobs")
    .insert({
      kind: args.kind,
      source: args.source,
      input: args.input as object,
      status: "running",
      progress: 0,
      started_at: new Date().toISOString(),
    })
    .select("id")
    .single();
  if (error) throw new Error(`createJob: ${error.message}`);
  return data.id as string;
}

export async function updateJobProgress(id: string, progress: number) {
  await supabaseAdmin
    .from("generation_jobs")
    .update({ progress, updated_at: new Date().toISOString() })
    .eq("id", id);
}

export async function completeJob(id: string, result: unknown, totalMs: number) {
  await supabaseAdmin
    .from("generation_jobs")
    .update({
      status: "succeeded",
      progress: 100,
      result: result as object,
      total_ms: totalMs,
      finished_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    })
    .eq("id", id);
}

export async function failJob(id: string, error: string, totalMs: number) {
  await supabaseAdmin
    .from("generation_jobs")
    .update({
      status: "failed",
      error,
      total_ms: totalMs,
      finished_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    })
    .eq("id", id);
}

export async function getJob(id: string) {
  const { data, error } = await supabaseAdmin
    .from("generation_jobs")
    .select("id, kind, status, progress, source, input, result, error, total_ms, created_at, started_at, finished_at")
    .eq("id", id)
    .maybeSingle();
  if (error) throw new Error(`getJob: ${error.message}`);
  return data;
}
