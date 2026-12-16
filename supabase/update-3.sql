-- =====================================================================
--  Kamínek – aktualizace 3: společný kalendář
--  Lze spustit opakovaně.
-- =====================================================================

create table if not exists public.events (
  id         uuid primary key default gen_random_uuid(),
  title      text not null check (char_length(title) between 1 and 120),
  note       text check (note is null or char_length(note) <= 500),
  day        date not null,
  end_day    date,
  time       time,
  kind       text not null default 'plan' check (kind in ('plan', 'together', 'me', 'partner', 'important')),
  created_by uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  constraint events_range check (end_day is null or end_day >= day)
);
create index if not exists events_day_idx on public.events (day);
alter table public.events enable row level security;
drop policy if exists "events_select" on public.events;
create policy "events_select" on public.events for select to authenticated
  using (public.is_member());
drop policy if exists "events_insert" on public.events;
create policy "events_insert" on public.events for insert to authenticated
  with check (public.is_member() and created_by = auth.uid());
drop policy if exists "events_update" on public.events;
create policy "events_update" on public.events for update to authenticated
  using (public.is_member()) with check (public.is_member());
drop policy if exists "events_delete" on public.events;
create policy "events_delete" on public.events for delete to authenticated
  using (public.is_member());
grant select, insert, update, delete on public.events to authenticated;

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'events'
  ) then
    alter publication supabase_realtime add table public.events;
  end if;
end $$;

-- Hotovo ✔ (aktualizace 3)
