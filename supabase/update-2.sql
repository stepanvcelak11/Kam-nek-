-- =====================================================================
--  Kamínek – aktualizace 2: Domů (nástěnka), Chat, Tipovačka bez tipu
--  Lze spustit opakovaně.
-- =====================================================================

-- 1) Tipovačka: tip na partnera už není potřeba
alter table public.answers alter column partner_guess drop not null;
alter table public.answers drop constraint if exists answers_partner_guess_check;
alter table public.answers drop constraint if exists answers_partner_guess_len;
alter table public.answers add constraint answers_partner_guess_len
  check (partner_guess is null or char_length(partner_guess) <= 1000);

-- 2) Nástěnka: fotka + vzkaz, které zůstanou, dokud je autor nezmění nebo nesmaže
create table if not exists public.boards (
  user_id    uuid primary key references public.profiles(id) on delete cascade,
  message    text check (message is null or char_length(message) <= 500),
  photo_path text,
  updated_at timestamptz not null default now()
);
alter table public.boards enable row level security;

-- 2b) Rychlý stav ("Jsem v pořádku", "Nemám čas"…)
alter table public.boards add column if not exists status text;
alter table public.boards add column if not exists status_at timestamptz;

drop policy if exists "boards_select" on public.boards;
create policy "boards_select" on public.boards for select to authenticated
  using (user_id = auth.uid() or user_id = public.partner_id());
drop policy if exists "boards_insert" on public.boards;
create policy "boards_insert" on public.boards for insert to authenticated
  with check (user_id = auth.uid() and public.is_member());
drop policy if exists "boards_update" on public.boards;
create policy "boards_update" on public.boards for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists "boards_delete" on public.boards;
create policy "boards_delete" on public.boards for delete to authenticated
  using (user_id = auth.uid());

-- 3) Chat
create table if not exists public.messages (
  id           uuid primary key default gen_random_uuid(),
  sender_id    uuid not null references public.profiles(id) on delete cascade,
  recipient_id uuid not null references public.profiles(id) on delete cascade,
  body         text not null check (char_length(body) between 1 and 2000),
  created_at   timestamptz not null default now(),
  read_at      timestamptz
);
create index if not exists messages_created_idx on public.messages (created_at desc);
alter table public.messages enable row level security;

drop policy if exists "messages_select" on public.messages;
create policy "messages_select" on public.messages for select to authenticated
  using (sender_id = auth.uid() or recipient_id = auth.uid());
drop policy if exists "messages_insert" on public.messages;
create policy "messages_insert" on public.messages for insert to authenticated
  with check (sender_id = auth.uid() and recipient_id = public.partner_id() and read_at is null);
drop policy if exists "messages_read" on public.messages;
create policy "messages_read" on public.messages for update to authenticated
  using (recipient_id = auth.uid()) with check (recipient_id = auth.uid());
drop policy if exists "messages_delete" on public.messages;
create policy "messages_delete" on public.messages for delete to authenticated
  using (sender_id = auth.uid());

-- 4) Oprávnění
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on public.boards to authenticated;
grant select, insert, delete on public.messages to authenticated;
revoke update on public.messages from authenticated;
grant update (read_at) on public.messages to authenticated;

-- 5) Fotky z nástěnky smí číst i partner
drop policy if exists "daily_photos_read" on storage.objects;
create policy "daily_photos_read" on storage.objects for select to authenticated
  using (
    bucket_id = 'daily-photos' and (
      (storage.foldername(name))[1] = auth.uid()::text
      or exists (select 1 from public.daily_photos  d where d.photo_path = name)
      or exists (select 1 from public.welcome_notes w where w.photo_path = name)
      or exists (select 1 from public.profiles      p where p.avatar_url = name)
      or exists (select 1 from public.boards        b where b.photo_path = name)
    )
  );

-- 6) Realtime
do $$
declare t text;
begin
  foreach t in array array['boards', 'messages'] loop
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t
    ) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;

-- Hotovo ✔ (aktualizace 2)
