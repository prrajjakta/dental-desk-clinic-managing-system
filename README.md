# Dental Desk

Multi-tenant dental clinic management for independent clinics in India: patients, dentists, appointments, treatments, billing, staff.
TanStack Start (React 19), Supabase (Postgres, Auth, RLS), Tailwind.

## Setup
Needs Node 22.12+ and your own Supabase project.

1. `npm install`
2. `cp .env.example .env`, then paste your Project URL and publishable key (Supabase → Project Settings → API). Never use the service-role/secret key.
3. Apply the database migrations (new, empty project):
   ```sh
   npx supabase login
   npx supabase link --project-ref YOUR_PROJECT_REF
   npx supabase db push
   ```
4. Supabase → Authentication → URL Configuration: set Site URL to `http://localhost:5173` and add `http://localhost:5173/auth` as a redirect URL.
5. `npm run dev` and open the URL it prints. If the port is not 5173, use that port in step 4.

Each signup creates a clinic with fictional demo data. To add a receptionist: Clinic & staff → Invite → Copy link (no email is sent; share the link yourself).

## Checks
`npm run typecheck`, `npm test`, `npm run lint`, `npm run build`.

`supabase/tests/` holds database rule tests for a **throwaway local Postgres only**:
`cat supabase/tests/stub.sql supabase/migrations/*.sql supabase/tests/rules.sql | psql -d scratch -v ON_ERROR_STOP=1`

## Deploy
- Node server: `npm run build && npm start`
- Vercel/Netlify: import the repo and set the `VITE_SUPABASE_*` and `SUPABASE_*` variables. Set `NITRO_PRESET=vercel` or `netlify` if it is not auto-detected.

Then add the production URL and `/auth` URL in Supabase's URL Configuration.

## Known gaps
- No password reset, invoice cancellation/discounts/tax, or appointment deletion (cancel instead).
- Receptionists can edit dentists and the price list.
- Lists are capped (100 recent treatment records, 500 invoices, 1000 patients); no pagination.
- No browser end-to-end tests.
