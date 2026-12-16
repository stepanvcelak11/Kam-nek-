# Kamínek

Soukromá PWA pro dva na dobu odloučení: domovská nástěnka (nejnovější fotka + vzkaz),
rychlé stavy („Jsem v pořádku“, „Teď nemám čas“…), chat s fotkami a hlasovkami,
fotka dne, otázka dne, společný kalendář, plánovač hovorů, hodiny u druhého, série dní, vzpomínky,
časové kapsle, wishlist, archiv s mozaikou, upozornění na mobil a tmavý režim.
Next.js 16 + Supabase.

## Jak to celé zprovoznit

### 1. Supabase
1. Na <https://supabase.com/dashboard> → **New project** (region **Central EU – Frankfurt**).
2. **SQL Editor → +** → vlož celý `supabase/schema.sql` a na konec připiš (se svými údaji):
   ```sql
   select public.setup_couple('stepan', 'tvoje-heslo', 'Štěpán', 'm',
                              'anicka', 'jeji-heslo', 'Anička', 'f',
                              '2027-01-01', '2027-06-30');
   ```
   → **Run**. Tím se založí oba účty, propojí se a nastaví se období.
   Přihlašuje se **jménem** (bez háčků, malými písmeny nevadí) a heslem, žádný e-mail.
3. **Aktualizace:** u už založeného projektu stačí v SQL Editoru jednou spustit celý
   `supabase/update-2.sql` a pak `supabase/update-3.sql` (kalendář). Dají se spustit
   i opakovaně, nic nesmažou.
4. **Project Settings → API Keys**: zkopíruj *Project URL* a *anon / publishable* klíč.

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

### 4. Instalace na mobil
- **iPhone (Safari):** Sdílet → *Přidat na plochu*.
- **Android (Chrome):** menu ⋮ → *Nainstalovat aplikaci*.
- **Upozornění:** v aplikaci **Profil → Upozornění → Zapnout** (na iPhonu jen z ikony na ploše).
  Klíče pro upozornění se vytvoří samy při prvním zapnutí a uloží se do databáze.

## Co kde je
| | |
|---|---|
| `supabase/schema.sql` | tabulky, RLS, funkce, Storage buckety, Realtime |
| `data/questions.json` | 180 otázek do Tipovačky |
| `components/` | obrazovky a části UI |
| `proxy.ts` | přesměrování nepřihlášených na `/login` |
| `public/sw.js`, `app/manifest.ts` | PWA |

Časové pásmo „dnešního dne“ je `Europe/Prague` – při změně uprav `public.app_timezone()` v SQL
i `NEXT_PUBLIC_TIMEZONE`.
