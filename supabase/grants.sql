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
