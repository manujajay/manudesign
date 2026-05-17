create table public.generation_logs (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  source text not null check (source in ('studio','mavey-api')),
  user_email text,
  prompt text not null,
  role text,
  style_preset text,
  marketing_style text,
  aspect text,
  provider text,
  model text,
  media_type text,
  status text not null check (status in ('ok','error')),
  error text,
  total_ms integer,
  media_url text
);

create index generation_logs_created_at_idx on public.generation_logs (created_at desc);

alter table public.generation_logs enable row level security;
-- intentionally no policies: access only via server-side admin client