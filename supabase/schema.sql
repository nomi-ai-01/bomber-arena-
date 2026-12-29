-- Bomber Arena: online play + login. Safe to run more than once.

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 16),
  hero text not null default 'rogue' check (char_length(hero) <= 24),
  wins int not null default 0 check (wins >= 0),
  games int not null default 0 check (games >= 0),
  created_at timestamptz not null default now()
);

create table if not exists public.rooms (
  code text primary key check (code ~ '^[A-Z2-9]{5}$'),
  host uuid not null default auth.uid() references auth.users (id) on delete cascade,
  status text not null default 'waiting' check (status in ('waiting', 'playing', 'closed')),
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;
alter table public.rooms enable row level security;

revoke all on public.profiles, public.rooms from anon, authenticated;
grant select, insert, update on public.profiles to authenticated;
grant select, insert, update, delete on public.rooms to authenticated;

drop policy if exists "profiles read" on public.profiles;
drop policy if exists "profiles add own" on public.profiles;
drop policy if exists "profiles edit own" on public.profiles;
create policy "profiles read" on public.profiles for select to authenticated using (true);
create policy "profiles add own" on public.profiles for insert to authenticated with check ((select auth.uid()) = id);
create policy "profiles edit own" on public.profiles for update to authenticated using ((select auth.uid()) = id) with check ((select auth.uid()) = id);

drop policy if exists "rooms read" on public.rooms;
drop policy if exists "rooms add own" on public.rooms;
drop policy if exists "rooms edit own" on public.rooms;
drop policy if exists "rooms remove own or old" on public.rooms;
create policy "rooms read" on public.rooms for select to authenticated using (true);
create policy "rooms add own" on public.rooms for insert to authenticated with check ((select auth.uid()) = host);
create policy "rooms edit own" on public.rooms for update to authenticated using ((select auth.uid()) = host) with check ((select auth.uid()) = host);
create policy "rooms remove own or old" on public.rooms for delete to authenticated using ((select auth.uid()) = host or created_at < now() - interval '1 day');

-- v5.2: quick match, trophies and account deletion
alter table public.rooms add column if not exists public boolean not null default false;
alter table public.profiles add column if not exists trophies int not null default 0 check (trophies >= 0);
alter table public.profiles add column if not exists week text not null default '' check (char_length(week) <= 12);
alter table public.profiles add column if not exists week_trophies int not null default 0 check (week_trophies >= 0);

-- a signed-in player can delete their own account; the profile and rooms go with it
create or replace function public.delete_account() returns void
language sql security definer set search_path = ''
as $$ delete from auth.users where id = auth.uid(); $$;
revoke all on function public.delete_account() from public, anon;
grant execute on function public.delete_account() to authenticated;
