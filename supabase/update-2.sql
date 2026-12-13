-- =====================================================================
--  Kamínek – aktualizace 2: Domů, Chat, rychlé info, hovory, upozornění…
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


-- =====================================================================
--  VELKÝ UPDATE: média v chatu, plánované hovory, časové pásmo, upozornění
-- =====================================================================

-- 7) Chat: fotky a hlasovky
alter table public.messages add column if not exists image_path text;
alter table public.messages add column if not exists audio_path text;
alter table public.messages drop constraint if exists messages_body_check;
alter table public.messages drop constraint if exists messages_content_check;
alter table public.messages add constraint messages_content_check check (
  char_length(body) <= 2000 and (char_length(body) > 0 or image_path is not null or audio_path is not null)
);

drop policy if exists "capsules_read" on storage.objects;
create policy "capsules_read" on storage.objects for select to authenticated
  using (
    bucket_id = 'voice-capsules' and (
      (storage.foldername(name))[1] = auth.uid()::text
      or exists (select 1 from public.capsules c where c.id::text = (storage.foldername(name))[2])
      or exists (select 1 from public.messages m where m.image_path = name or m.audio_path = name)
    )
  );

-- 8) Časové pásmo každého z vás (hodiny "u ní je teď…")
alter table public.profiles add column if not exists timezone text;
revoke update on public.profiles from authenticated;
grant update (display_name, avatar_url, gender, timezone) on public.profiles to authenticated;

-- 9) Plánované hovory
create table if not exists public.calls (
  id         uuid primary key default gen_random_uuid(),
  at         timestamptz not null,
  note       text check (note is null or char_length(note) <= 200),
  created_by uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now()
);
create index if not exists calls_at_idx on public.calls (at);
alter table public.calls enable row level security;
drop policy if exists "calls_all" on public.calls;
create policy "calls_all" on public.calls for all to authenticated
  using (public.is_member()) with check (public.is_member());
grant select, insert, update, delete on public.calls to authenticated;

-- 10) Upozornění (Web Push)
create table if not exists public.push_subscriptions (
  endpoint   text primary key,
  user_id    uuid not null references public.profiles(id) on delete cascade,
  p256dh     text not null,
  auth       text not null,
  created_at timestamptz not null default now()
);
alter table public.push_subscriptions enable row level security;
drop policy if exists "push_own" on public.push_subscriptions;
create policy "push_own" on public.push_subscriptions for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid() and public.is_member());
grant select, insert, update, delete on public.push_subscriptions to authenticated;

-- Klíče pro upozornění: vygeneruje je aplikace sama při prvním použití.
create table if not exists public.app_secrets (
  key   text primary key,
  value text not null
);
alter table public.app_secrets enable row level security;  -- žádné politiky = nikdo nečte přímo
revoke all on public.app_secrets from anon, authenticated;

create or replace function public.init_vapid(p_public text, p_private text)
returns text language plpgsql security definer set search_path = public as $$
begin
  if not public.is_member() then raise exception 'not allowed'; end if;
  insert into public.app_secrets (key, value) values ('vapid_public', p_public) on conflict (key) do nothing;
  insert into public.app_secrets (key, value) values ('vapid_private', p_private) on conflict (key) do nothing;
  return (select value from public.app_secrets where key = 'vapid_public');
end $$;

-- Pro odeslání upozornění partnerovi: jeho odběry + klíče (jen pro člena dvojice)
create or replace function public.push_targets()
returns table (endpoint text, p256dh text, auth text, vapid_public text, vapid_private text)
language sql stable security definer set search_path = public as $$
  select s.endpoint, s.p256dh, s.auth,
         (select value from public.app_secrets where key = 'vapid_public'),
         (select value from public.app_secrets where key = 'vapid_private')
  from public.push_subscriptions s
  where public.is_member() and s.user_id = public.partner_id()
$$;

create or replace function public.vapid_public()
returns text language sql stable security definer set search_path = public as $$
  select value from public.app_secrets where key = 'vapid_public' and public.is_member()
$$;

create or replace function public.drop_push(p_endpoint text)
returns void language sql security definer set search_path = public as $$
  delete from public.push_subscriptions where endpoint = p_endpoint and public.is_member()
    and user_id in (auth.uid(), public.partner_id())
$$;

revoke all on function public.init_vapid(text, text) from public, anon;
revoke all on function public.push_targets() from public, anon;
revoke all on function public.vapid_public() from public, anon;
revoke all on function public.drop_push(text) from public, anon;
grant execute on function public.init_vapid(text, text), public.push_targets(), public.vapid_public(), public.drop_push(text) to authenticated;

-- 11) Realtime pro nové tabulky
do $$
declare t text;
begin
  foreach t in array array['calls'] loop
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t
    ) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;

-- Hotovo ✔ (aktualizace 2)
