-- NoteHire v2: accounts, integrations, notes, recordings bucket.
-- Run once in the Supabase SQL editor. The existing "Waitlist" table is untouched.

create table if not exists public.integrations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  provider text not null check (provider in ('zoom', 'teams', 'slack')),
  external_id text,                 -- Zoom user id, Microsoft user id, Slack team id
  display_name text,
  access_token_enc text not null,   -- AES-256-GCM, see src/lib/crypto.ts
  refresh_token_enc text,
  expires_at timestamptz,
  meta jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  unique (user_id, provider)
);
create index if not exists integrations_lookup on public.integrations (provider, external_id);

-- Tokens must never reach the browser: RLS on, no policies. Only the service role touches this table.
alter table public.integrations enable row level security;

create table if not exists public.notes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  source text not null check (source in ('upload', 'mic', 'tab', 'zoom', 'teams', 'slack')),
  source_ref text,                  -- e.g. zoom:<meeting uuid>. Stops duplicate imports.
  title text not null default 'Untitled interview',
  status text not null default 'processing' check (status in ('processing', 'done', 'error')),
  transcript text,
  summary jsonb,
  error text,
  created_at timestamptz not null default now()
);
create unique index if not exists notes_source_ref_unique
  on public.notes (user_id, source_ref) where source_ref is not null;
create index if not exists notes_user_created on public.notes (user_id, created_at desc);

alter table public.notes enable row level security;
create policy "notes_select_own" on public.notes for select using (auth.uid() = user_id);
create policy "notes_delete_own" on public.notes for delete using (auth.uid() = user_id);
-- Inserts and updates happen server-side with the service role.

-- Live status updates in the dashboard
alter publication supabase_realtime add table public.notes;

-- Private bucket. Uploads use signed URLs from the server, and files are deleted after transcription.
insert into storage.buckets (id, name, public)
values ('recordings', 'recordings', false)
on conflict (id) do nothing;
