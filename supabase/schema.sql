-- Supabase SQL Schema for HeartGold Randomlocke Dashboard
-- Run this once in your Supabase SQL Editor (https://supabase.com/dashboard)

create table if not exists public.locke_rooms (
  room_id text primary key,
  state jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.locke_rooms enable row level security;

-- Ensure Data API access for public friend rooms (safe alongside RLS)
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on table public.locke_rooms to anon, authenticated;

-- Allow read/write access using the publishable/anon key for shared friend rooms
drop policy if exists "Allow public room access" on public.locke_rooms;
create policy "Allow public room access"
  on public.locke_rooms
  for all
  to anon, authenticated
  using (true)
  with check (true);
