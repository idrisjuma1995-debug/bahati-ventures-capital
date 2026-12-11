# Bahati Ventures Capital & Strategy

A responsive, empty-start portfolio tracker built with React, Vite and Supabase.

## Included features
- Secure email/password sign-up and sign-in using Supabase Auth.
- User-specific cloud records protected by Supabase Row Level Security.
- Add, edit and delete records for stocks, unit trusts, fixed income/cash, income logs and targets.
- Markets: NSE, USE, RSE, DSE and Global.
- Currencies: KES, USD, EUR, GBP, TZS, UGX and RWF.
- Dashboard, privacy toggle, editable indicative FX assumptions, JSON backup export/import.
- No sample holdings, balances or demo records are preloaded.

## 1. Create the Supabase database
1. Create a project at https://supabase.com/.
2. Open **SQL Editor** in the Supabase dashboard.
3. Open `supabase/schema.sql` from this project, copy its full contents, paste into SQL Editor and run it.
4. In Supabase, open **Project Settings → API** (or **Data API**) and copy the Project URL and the public anon/publishable key. Never put a service-role key in the browser app.

## 2. Run locally (optional)
Install Node.js, then in this project folder run:
```bash
npm install
cp .env.example .env
```
Edit `.env` with the Supabase URL and public anon key:
```env
VITE_SUPABASE_URL=https://YOUR_PROJECT_ID.supabase.co
VITE_SUPABASE_ANON_KEY=YOUR_PUBLIC_ANON_OR_PUBLISHABLE_KEY
```
Then:
```bash
npm run dev
```

## 3. Deploy with Vercel
1. Push this project folder to your GitHub repository.
2. Sign in at https://vercel.com/ and choose **Add New → Project**.
3. Import `bahati-ventures-capital`.
4. Vercel should detect Vite. Build command: `npm run build`; output directory: `dist`.
5. Before deploying, add these Environment Variables in Vercel:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
6. Deploy. When the deployment completes, open the Vercel URL.

## Important
- Supabase is required for accounts and cloud persistence. The project intentionally shows setup instructions until the Supabase URL and public key are configured.
- The FX rates are editable display assumptions and are not live exchange rates.
- JSON backup files contain personal financial data. Store them securely.
- The logo mark is currently a text-based BV placeholder. Replace it with the approved Bahati Ventures logo asset when available.
- This is a portfolio record-keeping tool, not a broker and does not place trades or provide live market prices.
