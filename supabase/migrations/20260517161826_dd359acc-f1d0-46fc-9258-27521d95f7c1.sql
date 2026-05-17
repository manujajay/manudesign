CREATE TABLE IF NOT EXISTS public.generation_jobs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  kind text NOT NULL,
  status text NOT NULL DEFAULT 'queued',
  source text,
  input jsonb,
  result jsonb,
  error text,
  progress integer NOT NULL DEFAULT 0,
  total_ms integer,
  started_at timestamptz,
  finished_at timestamptz
);

ALTER TABLE public.generation_jobs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "jobs are server-managed (no public access)"
  ON public.generation_jobs FOR SELECT
  USING (false);

CREATE INDEX IF NOT EXISTS idx_generation_jobs_created_at ON public.generation_jobs (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_generation_jobs_status ON public.generation_jobs (status);