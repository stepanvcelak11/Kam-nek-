# Na dálku 💌

Soukromá PWA pro dva na dobu odloučení: fotka dne, Tipovačka, časové kapsle,
odpočet do setkání, wishlist a archiv. Next.js 16 + Supabase.

## Jak to celé zprovoznit

### 1. Supabase
1. Na <https://supabase.com/dashboard> → **New project** (region **Central EU – Frankfurt**).
2. **SQL Editor → New query** → vlož celý `supabase/schema.sql` → **Run**.
3. **Authentication → Sign In / Providers** → vypni **Allow new users to sign up**.
4. **Authentication → Users → Add user → Create new user** – 2× (ty a ona), zaškrtni **Auto Confirm User**.
5. V **SQL Editoru** spusť (doplň e-maily a jména):
   ```sql
   select public.link_partners('ty@example.com', 'ona@example.com');
   update public.profiles set display_name = 'Tvoje jméno', gender = 'm'
     where id = (select id from auth.users where email = 'ty@example.com');
   update public.profiles set display_name = 'Její jméno', gender = 'f'
     where id = (select id from auth.users where email = 'ona@example.com');
   update public.app_settings set start_date = '2027-01-01', end_date = '2027-06-30';
   ```
   (Jména, rod i období jdou později změnit i v aplikaci v **Profilu**.)
6. **Project Settings → API Keys**: zkopíruj *Project URL* a *anon / publishable* klíč.

### 2. Spuštění na počítači (volitelné)
```bash
npm install
cp .env.local.example .env.local   # doplň URL a klíč
npm run dev                        # http://localhost:3000
```

### 3. Nasazení na Vercel
1. Na <https://vercel.com> → **Add New → Project** → importuj tento GitHub repozitář.
2. **Environment Variables**: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`,
   `NEXT_PUBLIC_TIMEZONE=Europe/Prague` → **Deploy**.
3. V Supabase **Authentication → URL Configuration** nastav **Site URL** na adresu z Vercelu.

### 4. Instalace na mobil
- **iPhone (Safari):** Sdílet → *Přidat na plochu*.
- **Android (Chrome):** menu ⋮ → *Nainstalovat aplikaci*.

## Co kde je
| | |
|---|---|
| `supabase/schema.sql` | tabulky, RLS, funkce, Storage buckety, Realtime |
| `data/questions.json` | 180 otázek do Tipovačky |
| `components/` | obrazovky a části UI |
| `proxy.ts` | přesměrování nepřihlášených na `/login` |
| `public/sw.js`, `app/manifest.ts` | PWA |

Uvítací obrazovka po otevření ukáže poslední vzkaz + fotku od partnera
(píše se v **Profilu → Uvítací vzkaz**); když žádný není, ukáže jeho poslední fotku dne.

Časové pásmo „dnešního dne“ je `Europe/Prague` – při změně uprav `public.app_timezone()` v SQL
i `NEXT_PUBLIC_TIMEZONE`.
