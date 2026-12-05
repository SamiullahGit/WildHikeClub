-- =====================================================================
-- Translation cache for trip / gallery content (run once in Supabase →
-- SQL Editor; safe to re-run). Already included in schema.sql for new
-- projects.
--
-- Each English sentence is machine-translated once per language and
-- stored here, so visitors get instant translations and Gemini is only
-- called for text it hasn't seen before.
-- =====================================================================
create table if not exists public.content_translations (
  lang         text not null,                 -- site language code, e.g. 'UR'
  source_hash  text not null,                 -- sha-256 of the English text
  source       text not null,
  translated   text not null,
  created_at   timestamptz not null default now(),
  primary key (lang, source_hash)
);

-- Only the server (service role) reads/writes this table: RLS on, no policies.
alter table public.content_translations enable row level security;
