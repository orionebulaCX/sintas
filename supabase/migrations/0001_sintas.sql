-- Sintas cloud schema (all optional — the app runs fully offline without it).

-- 1) Field observations & correction reports sent from devices (anonymous insert only).
create table if not exists public.observations (
  id          bigint generated always as identity primary key,
  device_id   text not null,
  kind        text not null check (kind in ('note','correction','sighting')),
  ref_id      text not null,             -- e.g. 'species:dioscorea-hispida'
  body        text not null check (char_length(body) <= 4000),
  lat         double precision,
  lon         double precision,
  created_at  timestamptz not null default now(),
  received_at timestamptz not null default now(),
  status      text not null default 'new' check (status in ('new','accepted','rejected'))
);
alter table public.observations enable row level security;
create policy "devices can submit" on public.observations for insert to anon with check (true);
-- No select policy for anon: submissions are private to maintainers (service role / dashboard).

-- 2) Disaster event history written by the disaster-feed edge function.
create table if not exists public.disaster_events (
  id         text primary key,
  source     text not null,
  type       text not null,
  title      text not null,
  time       timestamptz not null,
  lat        double precision,
  lon        double precision,
  magnitude  double precision,
  severity   smallint not null,
  tsunami    boolean default false,
  area       text,
  url        text,
  detail     text,
  updated_at timestamptz not null default now()
);
create index if not exists disaster_events_time_idx on public.disaster_events (time desc);
alter table public.disaster_events enable row level security;
create policy "public read events" on public.disaster_events for select to anon using (true);

-- 3) Public storage bucket for data packs (alternative to hosting /data on Vercel).
insert into storage.buckets (id, name, public) values ('sintas-data', 'sintas-data', true)
on conflict (id) do nothing;

-- Optional: refresh every 5 minutes with pg_cron + pg_net (enable both extensions first):
-- select cron.schedule('sintas-disaster-feed', '*/5 * * * *',
--   $$ select net.http_post(url := 'https://<project>.supabase.co/functions/v1/disaster-feed',
--        headers := jsonb_build_object('Authorization', 'Bearer <service-role-key>')) $$);
