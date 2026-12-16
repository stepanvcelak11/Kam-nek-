-- =====================================================================
--  "Kamínek" – soukromá PWA pro dva
--  Kompletní schéma pro Supabase: tabulky, RLS, funkce, triggery,
--  Storage buckety + politiky a Realtime.
--  Spusť celé najednou v Supabase → SQL Editor → New query → Run.
--  Skript je idempotentní tam, kde to jde (lze ho pustit znovu).
-- =====================================================================

create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------------
-- 0) Konfigurace: časové pásmo, podle kterého se počítá "dnešní den".
--    Pokud bude jeden z vás v jiném pásmu, dohodněte se na jednom
--    (obvykle Europe/Prague) a stejné dejte do .env.local.
-- ---------------------------------------------------------------------
create or replace function public.app_timezone()
returns text language sql immutable as $$ select 'Europe/Prague'::text $$;

create or replace function public.today_local()
returns date language sql stable as $$
  select (now() at time zone public.app_timezone())::date
$$;

-- ---------------------------------------------------------------------
-- 1) PROFILY
-- ---------------------------------------------------------------------
create table if not exists public.profiles (
  id           uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default 'Já',
  avatar_url   text,                       -- cesta v bucketu daily-photos
  partner_id   uuid references public.profiles(id) on delete set null,
  created_at   timestamptz not null default now()
);
-- Rod pro správné české tvary ("odpověděl" / "odpověděla")
alter table public.profiles add column if not exists gender text check (gender in ('m', 'f'));

-- Automatické založení profilu při vytvoření uživatele v Auth
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, display_name)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'display_name', split_part(new.email, '@', 1))
  )
  on conflict (id) do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Doplnění profilů pro uživatele, kteří už existovali před spuštěním skriptu
insert into public.profiles (id, display_name)
select u.id, split_part(u.email, '@', 1) from auth.users u
on conflict (id) do nothing;

-- Pomocné funkce (security definer => žádná rekurze v RLS)
create or replace function public.partner_id()
returns uuid language sql stable security definer set search_path = public as $$
  select partner_id from public.profiles where id = auth.uid()
$$;

create or replace function public.is_member()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and partner_id is not null
  )
$$;

-- Propojení dvojice – spouští se JEN ručně v SQL editoru (ne z aplikace)
create or replace function public.link_partners(email_a text, email_b text)
returns void language plpgsql security definer set search_path = public as $$
declare a uuid; b uuid;
begin
  select id into a from auth.users where lower(email) = lower(email_a);
  select id into b from auth.users where lower(email) = lower(email_b);
  if a is null or b is null then
    raise exception 'Uživatel nenalezen – zkontroluj e-maily.';
  end if;
  update public.profiles set partner_id = b where id = a;
  update public.profiles set partner_id = a where id = b;
end $$;
revoke all on function public.link_partners(text, text) from public, anon, authenticated;

-- Přihlašování jménem místo e-mailu: "stepan" → stepan@nadalku.app
-- (e-mail je jen technický, nikam se nic neposílá)
create or replace function public.login_email(username text)
returns text language sql immutable as $$
  select case when position('@' in username) > 0 then lower(trim(username))
              else lower(trim(username)) || '@nadalku.app' end
$$;

-- Založí (nebo aktualizuje) jeden účet se jménem a heslem. Spouští se jen v SQL editoru.
create or replace function public.upsert_login(username text, password text, p_display_name text, p_gender text)
returns uuid language plpgsql security definer set search_path = public, extensions, auth as $$
declare uid uuid; mail text := public.login_email(username);
begin
  if length(coalesce(password, '')) < 6 then
    raise exception 'Heslo pro "%" musí mít aspoň 6 znaků.', username;
  end if;
  select id into uid from auth.users where lower(email) = mail;
  if uid is null then
    uid := gen_random_uuid();
    insert into auth.users (
      instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
      raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
      confirmation_token, recovery_token, email_change_token_new, email_change
    ) values (
      '00000000-0000-0000-0000-000000000000', uid, 'authenticated', 'authenticated', mail,
      extensions.crypt(password, extensions.gen_salt('bf')), now(),
      '{"provider":"email","providers":["email"]}'::jsonb,
      jsonb_build_object('display_name', p_display_name), now(), now(), '', '', '', ''
    );
    insert into auth.identities (provider_id, user_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
    values (uid::text, uid, jsonb_build_object('sub', uid::text, 'email', mail, 'email_verified', true),
            'email', now(), now(), now());
  else
    update auth.users
       set encrypted_password = extensions.crypt(password, extensions.gen_salt('bf')),
           email_confirmed_at = coalesce(email_confirmed_at, now()), updated_at = now()
     where id = uid;
  end if;
  insert into public.profiles (id, display_name) values (uid, p_display_name)
  on conflict (id) do update set display_name = excluded.display_name;
  update public.profiles set gender = p_gender where id = uid;
  return uid;
end $$;
revoke all on function public.upsert_login(text, text, text, text) from public, anon, authenticated;

-- Vše najednou: dva účty, propojení a období odloučení
create or replace function public.setup_couple(
  user_a text, pass_a text, name_a text, gender_a text,
  user_b text, pass_b text, name_b text, gender_b text,
  p_start date default null, p_end date default null
) returns text language plpgsql security definer set search_path = public as $$
declare a uuid; b uuid;
begin
  a := public.upsert_login(user_a, pass_a, name_a, gender_a);
  b := public.upsert_login(user_b, pass_b, name_b, gender_b);
  update public.profiles set partner_id = b where id = a;
  update public.profiles set partner_id = a where id = b;
  if p_start is not null and p_end is not null then
    update public.app_settings set start_date = p_start, end_date = p_end where id = 1;
  end if;
  return 'Hotovo! Přihlaste se jako "' || user_a || '" a "' || user_b || '".';
end $$;
revoke all on function public.setup_couple(text, text, text, text, text, text, text, text, date, date) from public, anon, authenticated;

alter table public.profiles enable row level security;

drop policy if exists "profiles_select" on public.profiles;
create policy "profiles_select" on public.profiles for select to authenticated
  using (id = auth.uid() or id = public.partner_id());

drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own" on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

-- Uživatel smí měnit jen jméno, avatar a rod, nikdy partner_id
revoke update on public.profiles from authenticated, anon;
grant  update (display_name, avatar_url, gender) on public.profiles to authenticated;

-- ---------------------------------------------------------------------
-- 2) UVÍTACÍ OBRAZOVKA – vzkaz + fotka od partnera
--    Zobrazuje se poslední vzkaz, který mi partner napsal.
-- ---------------------------------------------------------------------
create table if not exists public.welcome_notes (
  id           uuid primary key default gen_random_uuid(),
  author_id    uuid not null references public.profiles(id) on delete cascade,
  recipient_id uuid not null references public.profiles(id) on delete cascade,
  message      text not null check (char_length(message) between 1 and 500),
  photo_path   text,                       -- daily-photos/{author}/welcome/...
  created_at   timestamptz not null default now()
);
create index if not exists welcome_notes_recipient_idx
  on public.welcome_notes (recipient_id, created_at desc);

alter table public.welcome_notes enable row level security;

drop policy if exists "welcome_select" on public.welcome_notes;
create policy "welcome_select" on public.welcome_notes for select to authenticated
  using (author_id = auth.uid() or recipient_id = auth.uid());

drop policy if exists "welcome_insert" on public.welcome_notes;
create policy "welcome_insert" on public.welcome_notes for insert to authenticated
  with check (author_id = auth.uid() and recipient_id = public.partner_id());

drop policy if exists "welcome_delete" on public.welcome_notes;
create policy "welcome_delete" on public.welcome_notes for delete to authenticated
  using (author_id = auth.uid());

-- ---------------------------------------------------------------------
-- 3) FOTKA DNE (BeReal pro dva)
-- ---------------------------------------------------------------------
create table if not exists public.daily_photos (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references public.profiles(id) on delete cascade,
  day        date not null,
  photo_path text not null,                -- daily-photos/{user}/{day}-{rand}.jpg
  caption    text check (caption is null or char_length(caption) <= 140),
  created_at timestamptz not null default now(),
  unique (user_id, day)
);
create index if not exists daily_photos_day_idx on public.daily_photos (day desc);

create or replace function public.i_have_photo(p_day date)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.daily_photos where user_id = auth.uid() and day = p_day)
$$;

alter table public.daily_photos enable row level security;

-- Partnerovu fotku vidím, až když mám svou (nebo když je den už minulý → archiv)
drop policy if exists "photos_select" on public.daily_photos;
create policy "photos_select" on public.daily_photos for select to authenticated
  using (
    user_id = auth.uid()
    or (user_id = public.partner_id()
        and (day < public.today_local() or public.i_have_photo(day)))
  );

drop policy if exists "photos_insert" on public.daily_photos;
create policy "photos_insert" on public.daily_photos for insert to authenticated
  with check (
    user_id = auth.uid() and public.is_member()
    and day between public.today_local() - 1 and public.today_local() + 1
  );

drop policy if exists "photos_update_own_today" on public.daily_photos;
create policy "photos_update_own_today" on public.daily_photos for update to authenticated
  using (user_id = auth.uid() and day >= public.today_local() - 1)
  with check (user_id = auth.uid());

-- Emoji reakce (jedna reakce od každého na fotku, lze změnit)
create table if not exists public.photo_reactions (
  id         uuid primary key default gen_random_uuid(),
  photo_id   uuid not null references public.daily_photos(id) on delete cascade,
  user_id    uuid not null references public.profiles(id) on delete cascade,
  emoji      text not null check (emoji in ('❤️','😂','🥺','🔥')),
  created_at timestamptz not null default now(),
  unique (photo_id, user_id)
);

alter table public.photo_reactions enable row level security;

drop policy if exists "reactions_select" on public.photo_reactions;
create policy "reactions_select" on public.photo_reactions for select to authenticated
  using (exists (select 1 from public.daily_photos p where p.id = photo_id)); -- dědí RLS fotek

drop policy if exists "reactions_write" on public.photo_reactions;
create policy "reactions_write" on public.photo_reactions for insert to authenticated
  with check (user_id = auth.uid() and exists (select 1 from public.daily_photos p where p.id = photo_id));

drop policy if exists "reactions_update" on public.photo_reactions;
create policy "reactions_update" on public.photo_reactions for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists "reactions_delete" on public.photo_reactions;
create policy "reactions_delete" on public.photo_reactions for delete to authenticated
  using (user_id = auth.uid());

-- ---------------------------------------------------------------------
-- 4) OTÁZKA DNE (Tipovačka)
-- ---------------------------------------------------------------------
create table if not exists public.answers (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null references public.profiles(id) on delete cascade,
  day            date not null,
  question_index int  not null check (question_index between 0 and 179),
  my_answer      text not null check (char_length(my_answer) between 1 and 1000),
  partner_guess  text not null check (char_length(partner_guess) between 1 and 1000),
  created_at     timestamptz not null default now(),
  unique (user_id, day)
);
create index if not exists answers_day_idx on public.answers (day desc);

create or replace function public.i_have_answer(p_day date)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.answers where user_id = auth.uid() and day = p_day)
$$;

alter table public.answers enable row level security;

drop policy if exists "answers_select" on public.answers;
create policy "answers_select" on public.answers for select to authenticated
  using (
    user_id = auth.uid()
    or (user_id = public.partner_id()
        and (day < public.today_local() or public.i_have_answer(day)))
  );

-- Odpověď nelze po odeslání měnit (žádná UPDATE politika) – férovost tipů
drop policy if exists "answers_insert" on public.answers;
create policy "answers_insert" on public.answers for insert to authenticated
  with check (
    user_id = auth.uid() and public.is_member()
    and day between public.today_local() - 1 and public.today_local() + 1
  );

-- Stav partnera bez odhalení obsahu (pro rozmazanou kartu / "Čekáme na odpověď")
create or replace function public.partner_status(p_day date)
returns table (partner_has_photo boolean, partner_has_answer boolean)
language sql stable security definer set search_path = public as $$
  select
    exists (select 1 from public.daily_photos where user_id = public.partner_id() and day = p_day),
    exists (select 1 from public.answers      where user_id = public.partner_id() and day = p_day)
$$;

-- Hodnocení tipu: "Trefa!" / "Vedle".
-- rater = ten, o jehož odpověď šlo; guesser = partner, který tipoval.
create table if not exists public.guess_ratings (
  id         uuid primary key default gen_random_uuid(),
  day        date not null,
  rater_id   uuid not null references public.profiles(id) on delete cascade,
  guesser_id uuid not null references public.profiles(id) on delete cascade,
  correct    boolean not null,
  created_at timestamptz not null default now(),
  unique (day, rater_id)
);

alter table public.guess_ratings enable row level security;

drop policy if exists "ratings_select" on public.guess_ratings;
create policy "ratings_select" on public.guess_ratings for select to authenticated
  using (rater_id = auth.uid() or guesser_id = auth.uid());

drop policy if exists "ratings_insert" on public.guess_ratings;
create policy "ratings_insert" on public.guess_ratings for insert to authenticated
  with check (
    rater_id = auth.uid() and guesser_id = public.partner_id()
    and public.i_have_answer(day)
    and exists (select 1 from public.answers a where a.user_id = guesser_id and a.day = guess_ratings.day)
  );

drop policy if exists "ratings_update" on public.guess_ratings;
create policy "ratings_update" on public.guess_ratings for update to authenticated
  using (rater_id = auth.uid()) with check (rater_id = auth.uid());

-- Skóre: kolik tref nasbíral každý z dvojice
create or replace function public.scoreboard()
returns table (user_id uuid, points bigint)
language sql stable security definer set search_path = public as $$
  select p.id, count(r.id) filter (where r.correct)
  from public.profiles p
  left join public.guess_ratings r on r.guesser_id = p.id
  where p.id in (auth.uid(), public.partner_id())
  group by p.id
$$;

-- Komentáře pod otázkou
create table if not exists public.question_comments (
  id         uuid primary key default gen_random_uuid(),
  day        date not null,
  user_id    uuid not null references public.profiles(id) on delete cascade,
  body       text not null check (char_length(body) between 1 and 500),
  created_at timestamptz not null default now()
);
create index if not exists question_comments_day_idx on public.question_comments (day, created_at);

alter table public.question_comments enable row level security;

drop policy if exists "comments_select" on public.question_comments;
create policy "comments_select" on public.question_comments for select to authenticated
  using (user_id = auth.uid() or user_id = public.partner_id());

drop policy if exists "comments_insert" on public.question_comments;
create policy "comments_insert" on public.question_comments for insert to authenticated
  with check (user_id = auth.uid() and public.is_member());

drop policy if exists "comments_delete" on public.question_comments;
create policy "comments_delete" on public.question_comments for delete to authenticated
  using (user_id = auth.uid());

-- Témata k večernímu hovoru
create table if not exists public.call_topics (
  id             uuid primary key default gen_random_uuid(),
  day            date not null unique,
  question_index int  not null check (question_index between 0 and 179),
  added_by       uuid not null references public.profiles(id) on delete cascade,
  done           boolean not null default false,
  done_at        timestamptz,
  created_at     timestamptz not null default now()
);

alter table public.call_topics enable row level security;

drop policy if exists "topics_select" on public.call_topics;
create policy "topics_select" on public.call_topics for select to authenticated
  using (public.is_member());

drop policy if exists "topics_insert" on public.call_topics;
create policy "topics_insert" on public.call_topics for insert to authenticated
  with check (added_by = auth.uid() and public.is_member());

drop policy if exists "topics_update" on public.call_topics;
create policy "topics_update" on public.call_topics for update to authenticated
  using (public.is_member()) with check (public.is_member());

drop policy if exists "topics_delete" on public.call_topics;
create policy "topics_delete" on public.call_topics for delete to authenticated
  using (public.is_member());

-- ---------------------------------------------------------------------
-- 5) ČASOVÉ KAPSLE
--    Příjemce vidí obsah (text, fotka, hlas) až po odemčení. Do té doby
--    dostává jen "obálku" přes funkci capsule_envelopes().
-- ---------------------------------------------------------------------
create table if not exists public.capsules (
  id           uuid primary key default gen_random_uuid(),
  author_id    uuid not null references public.profiles(id) on delete cascade,
  recipient_id uuid not null references public.profiles(id) on delete cascade,
  title        text not null check (char_length(title) between 1 and 120),
  body         text check (body is null or char_length(body) <= 5000),
  photo_path   text,                      -- voice-capsules/{author}/{capsule}/photo.jpg
  voice_path   text,                      -- voice-capsules/{author}/{capsule}/voice.webm
  lock_type    text not null check (lock_type in ('time', 'mood')),
  unlock_at    timestamptz,
  mood_label   text check (mood_label is null or char_length(mood_label) <= 120),
  opened_at    timestamptz,
  created_at   timestamptz not null default now(),
  check (
    (lock_type = 'time' and unlock_at is not null) or
    (lock_type = 'mood' and mood_label is not null)
  ),
  check (body is not null or photo_path is not null or voice_path is not null)
);
create index if not exists capsules_recipient_idx on public.capsules (recipient_id, created_at desc);

alter table public.capsules enable row level security;

drop policy if exists "capsules_select" on public.capsules;
create policy "capsules_select" on public.capsules for select to authenticated
  using (
    author_id = auth.uid()
    or (recipient_id = auth.uid() and (
          (lock_type = 'time' and unlock_at <= now())
       or (lock_type = 'mood' and opened_at is not null)))
  );

drop policy if exists "capsules_insert" on public.capsules;
create policy "capsules_insert" on public.capsules for insert to authenticated
  with check (
    author_id = auth.uid() and recipient_id = public.partner_id() and opened_at is null
  );

-- Autor smí doplnit cesty k médiím po uploadu, dokud kapsle není otevřená
drop policy if exists "capsules_update_author" on public.capsules;
create policy "capsules_update_author" on public.capsules for update to authenticated
  using (author_id = auth.uid() and opened_at is null)
  with check (author_id = auth.uid() and opened_at is null);

drop policy if exists "capsules_delete_author" on public.capsules;
create policy "capsules_delete_author" on public.capsules for delete to authenticated
  using (author_id = auth.uid());

-- Obálky přijatých kapslí (bez obsahu)
create or replace function public.capsule_envelopes()
returns table (
  id uuid, author_id uuid, title text, lock_type text, unlock_at timestamptz,
  mood_label text, opened_at timestamptz, created_at timestamptz,
  has_text boolean, has_photo boolean, has_voice boolean, is_unlocked boolean
)
language sql stable security definer set search_path = public as $$
  select c.id, c.author_id, c.title, c.lock_type, c.unlock_at, c.mood_label,
         c.opened_at, c.created_at,
         c.body is not null, c.photo_path is not null, c.voice_path is not null,
         (c.lock_type = 'time' and c.unlock_at <= now())
           or (c.lock_type = 'mood' and c.opened_at is not null)
  from public.capsules c
  where c.recipient_id = auth.uid()
  order by c.created_at desc
$$;

-- Otevření kapsle příjemcem (nouzová obálka kdykoliv, časová až po datu)
create or replace function public.open_capsule(p_id uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  update public.capsules
     set opened_at = now()
   where id = p_id
     and recipient_id = auth.uid()
     and opened_at is null
     and (lock_type = 'mood' or (lock_type = 'time' and unlock_at <= now()));
end $$;

-- ---------------------------------------------------------------------
-- 6) WISHLIST PO NÁVRATU
-- ---------------------------------------------------------------------
create table if not exists public.wishlist_items (
  id         uuid primary key default gen_random_uuid(),
  title      text not null check (char_length(title) between 1 and 120),
  note       text check (note is null or char_length(note) <= 500),
  category   text not null default 'jine'
             check (category in ('jidlo', 'vylet', 'doma', 'rande', 'jine')),
  priority   boolean not null default false,
  done       boolean not null default false,
  done_at    timestamptz,
  created_by uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now()
);

alter table public.wishlist_items enable row level security;

drop policy if exists "wishlist_select" on public.wishlist_items;
create policy "wishlist_select" on public.wishlist_items for select to authenticated
  using (public.is_member());

drop policy if exists "wishlist_insert" on public.wishlist_items;
create policy "wishlist_insert" on public.wishlist_items for insert to authenticated
  with check (created_by = auth.uid() and public.is_member());

drop policy if exists "wishlist_update" on public.wishlist_items;
create policy "wishlist_update" on public.wishlist_items for update to authenticated
  using (public.is_member()) with check (public.is_member());

drop policy if exists "wishlist_delete" on public.wishlist_items;
create policy "wishlist_delete" on public.wishlist_items for delete to authenticated
  using (public.is_member());

-- ---------------------------------------------------------------------
-- 6b) NASTAVENÍ DVOJICE – období odloučení (upravitelné v aplikaci)
-- ---------------------------------------------------------------------
create table if not exists public.app_settings (
  id         int primary key default 1 check (id = 1),   -- vždy jen jeden řádek
  start_date date not null,
  end_date   date not null,
  updated_by uuid references public.profiles(id) on delete set null,
  updated_at timestamptz not null default now(),
  check (end_date > start_date)
);
insert into public.app_settings (id, start_date, end_date)
values (1, current_date, current_date + 180)
on conflict (id) do nothing;

alter table public.app_settings enable row level security;

drop policy if exists "settings_select" on public.app_settings;
create policy "settings_select" on public.app_settings for select to authenticated
  using (public.is_member());

drop policy if exists "settings_update" on public.app_settings;
create policy "settings_update" on public.app_settings for update to authenticated
  using (public.is_member()) with check (public.is_member() and updated_by = auth.uid());

revoke insert, delete on public.app_settings from authenticated, anon;

-- ---------------------------------------------------------------------
-- 7) PRÁVA NA FUNKCE
-- ---------------------------------------------------------------------
revoke execute on function public.partner_status(date)   from public, anon;
revoke execute on function public.scoreboard()           from public, anon;
revoke execute on function public.capsule_envelopes()    from public, anon;
revoke execute on function public.open_capsule(uuid)     from public, anon;
grant  execute on function public.partner_status(date)   to authenticated;
grant  execute on function public.scoreboard()           to authenticated;
grant  execute on function public.capsule_envelopes()    to authenticated;
grant  execute on function public.open_capsule(uuid)     to authenticated;

-- Oprávnění pro přihlášené uživatele (novější Supabase projekty je nedávají automaticky).
-- Řádky (RLS) dál hlídají, že každý vidí jen data vaší dvojice.
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
revoke update on public.profiles from authenticated;
grant update (display_name, avatar_url, gender) on public.profiles to authenticated;
revoke insert, delete on public.app_settings from authenticated;
grant execute on function
  public.app_timezone(), public.today_local(), public.partner_id(), public.is_member(),
  public.i_have_photo(date), public.i_have_answer(date), public.partner_status(date),
  public.scoreboard(), public.capsule_envelopes(), public.open_capsule(uuid)
to authenticated;

-- ---------------------------------------------------------------------
-- 8) STORAGE – soukromé buckety
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('daily-photos',   'daily-photos',   false, 5242880,
     array['image/jpeg','image/png','image/webp']),
  ('voice-capsules', 'voice-capsules', false, 20971520,
     array['audio/webm','audio/ogg','audio/mp4','audio/mpeg','audio/aac','audio/wav',
           'image/jpeg','image/png','image/webp'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- daily-photos: cesty {user_id}/{day}-x.jpg, {user_id}/welcome/x.jpg, {user_id}/avatar/x.jpg
drop policy if exists "daily_photos_upload_own" on storage.objects;
create policy "daily_photos_upload_own" on storage.objects for insert to authenticated
  with check (
    bucket_id = 'daily-photos'
    and (storage.foldername(name))[1] = auth.uid()::text
    and public.is_member()
  );

drop policy if exists "daily_photos_update_own" on storage.objects;
create policy "daily_photos_update_own" on storage.objects for update to authenticated
  using (bucket_id = 'daily-photos' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "daily_photos_delete_own" on storage.objects;
create policy "daily_photos_delete_own" on storage.objects for delete to authenticated
  using (bucket_id = 'daily-photos' and (storage.foldername(name))[1] = auth.uid()::text);

-- Čtení: vlastní soubory, nebo soubor, na který odkazuje řádek, který smím vidět
-- (RLS tabulek tak hlídá i zámek fotky dne).
drop policy if exists "daily_photos_read" on storage.objects;
create policy "daily_photos_read" on storage.objects for select to authenticated
  using (
    bucket_id = 'daily-photos' and (
      (storage.foldername(name))[1] = auth.uid()::text
      or exists (select 1 from public.daily_photos  d where d.photo_path = name)
      or exists (select 1 from public.welcome_notes w where w.photo_path = name)
      or exists (select 1 from public.profiles      p where p.avatar_url = name)
    )
  );

-- voice-capsules: cesty {author_id}/{capsule_id}/voice.webm | photo.jpg
drop policy if exists "capsules_upload_own" on storage.objects;
create policy "capsules_upload_own" on storage.objects for insert to authenticated
  with check (
    bucket_id = 'voice-capsules'
    and (storage.foldername(name))[1] = auth.uid()::text
    and public.is_member()
  );

drop policy if exists "capsules_delete_own" on storage.objects;
create policy "capsules_delete_own" on storage.objects for delete to authenticated
  using (bucket_id = 'voice-capsules' and (storage.foldername(name))[1] = auth.uid()::text);

-- Příjemce čte médium jen u odemčené kapsle (RLS tabulky capsules)
drop policy if exists "capsules_read" on storage.objects;
create policy "capsules_read" on storage.objects for select to authenticated
  using (
    bucket_id = 'voice-capsules' and (
      (storage.foldername(name))[1] = auth.uid()::text
      or exists (select 1 from public.capsules c where c.id::text = (storage.foldername(name))[2])
    )
  );

-- ---------------------------------------------------------------------
-- 9) REALTIME
-- ---------------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array[
    'daily_photos','photo_reactions','answers','guess_ratings',
    'question_comments','call_topics','capsules','wishlist_items','welcome_notes',
    'app_settings'
  ] loop
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t
    ) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;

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

-- ---------------------------------------------------------------------
-- Společný kalendář (aktualizace 3)
-- ---------------------------------------------------------------------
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

-- Hotovo ✔
