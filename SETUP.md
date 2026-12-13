# Krok 1 – Nastavení Supabase

## 1. Projekt
1. Na <https://supabase.com/dashboard> → **New project**.
2. Region: **Central EU (Frankfurt)**. Silné heslo k DB si ulož.

## 2. Databáze, Storage a Realtime (jedním skriptem)
1. Levé menu → **SQL Editor** → **New query**.
2. Vlož celý obsah `supabase/schema.sql` → **Run**. Má skončit „Success. No rows returned“.
3. Kontrola: **Storage** ukazuje buckety `daily-photos` a `voice-capsules` (oba *Private*),
   **Table Editor** ukazuje tabulky s ikonou zámku (RLS zapnuté).

## 3. Zakázat veřejnou registraci
**Authentication → Sign In / Providers**:
- **Allow new users to sign up** → **vypnout**.
- Email provider nech zapnutý; **Confirm email** můžeš vypnout (uživatele zakládáš ručně).

## 4. Založit vás dva
**Authentication → Users → Add user → Create new user**
- e-mail + heslo, zaškrtni **Auto Confirm User**. Udělej 2×.
- Profily se založí automaticky (trigger).

## 5. Propojit dvojici a nastavit jména
V **SQL Editoru** spusť (s vašimi e-maily a jmény):
```sql
select public.link_partners('ty@example.com', 'ona@example.com');
update public.profiles set display_name = 'Štěpán' where id = (select id from auth.users where email = 'ty@example.com');
update public.profiles set display_name = 'Jméno'  where id = (select id from auth.users where email = 'ona@example.com');
```
Bez propojení aplikace nic nedovolí zapsat (RLS vyžaduje `partner_id`).

## 6. Klíče do `.env.local`
**Project Settings → API Keys** (příp. **Data API**): zkopíruj *Project URL* a *anon / publishable* key.
Zkopíruj `.env.local.example` → `.env.local` a doplň:

| Proměnná | Hodnota |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | anon / publishable key (**nikdy** `service_role`) |
| `NEXT_PUBLIC_START_DATE` | den odjezdu `RRRR-MM-DD` |
| `NEXT_PUBLIC_END_DATE` | den návratu `RRRR-MM-DD` |
| `NEXT_PUBLIC_TIMEZONE` | `Europe/Prague` (musí sedět s `app_timezone()` v SQL) |

## Co skript hlídá (RLS)
- Data vidíte jen vy dva; zápis jen propojený pár.
- **Fotka dne:** partnerovu fotku (řádek i soubor) dostaneš až po nahrání své. Minulé dny jsou v archivu odemčené.
- **Tipovačka:** partnerovu odpověď a tip uvidíš až po odeslání své; odpověď už nejde změnit.
  „Trefa/Vedle“ hodnotí jen ten, o jehož odpověď šlo.
- **Kapsle:** příjemce vidí do odemčení jen obálku (`capsule_envelopes()`); obsah i soubory až po datu,
  resp. po otevření nouzové obálky (`open_capsule()`).
- **Uvítací obrazovka:** tabulka `welcome_notes` – vzkaz + volitelná fotka, kterou ti partner nechal.
