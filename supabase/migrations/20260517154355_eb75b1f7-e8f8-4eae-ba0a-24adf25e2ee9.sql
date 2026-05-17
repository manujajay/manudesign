ALTER TABLE public.generation_logs
  ADD COLUMN IF NOT EXISTS endpoint text,
  ADD COLUMN IF NOT EXISTS status_code integer,
  ADD COLUMN IF NOT EXISTS request_payload jsonb,
  ADD COLUMN IF NOT EXISTS artifact jsonb,
  ADD COLUMN IF NOT EXISTS client_ip text,
  ADD COLUMN IF NOT EXISTS user_agent text;

CREATE INDEX IF NOT EXISTS generation_logs_created_at_idx
  ON public.generation_logs (created_at DESC);
CREATE INDEX IF NOT EXISTS generation_logs_status_idx
  ON public.generation_logs (status);
CREATE INDEX IF NOT EXISTS generation_logs_source_idx
  ON public.generation_logs (source);