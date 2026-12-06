# WILD Hike Club

Booking site and admin portal for WILD Hike Club (Islamabad · Lahore · Faisalabad).
Built with Next.js 14 (App Router), React 18, TypeScript, Tailwind CSS, Lucide and Supabase (Postgres, Auth, Storage).

- **Public site:** `/`, `/hikes`, `/tours`, `/gallery`, `/custom`, `/about`, `/login`. The design is ported from `reference-design.html`.
- **Admin portal:** `/admin` has the overview, trips, bookings and payment checks, custom quotes, and gallery. Only users whose `profiles.role` is `admin` can open it.

## 1. Set up Supabase

1. Create a project at [supabase.com](https://supabase.com).
2. In **SQL Editor**, run [`supabase/schema.sql`](supabase/schema.sql). It creates the tables, RLS policies, booking RPCs and storage buckets.
3. Then run [`supabase/seed.sql`](supabase/seed.sql). It adds the 6 trips and 6 gallery photos.

Both scripts are safe to run more than once.

## 2. Environment variables

Copy `.env.local.example` to `.env.local` and fill in the values from **Supabase → Project Settings → API**:

| Key | What it is |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Project URL, e.g. `https://abcd.supabase.co` |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | `anon` public key. Browser-safe because RLS enforces access. |
| `SUPABASE_SERVICE_ROLE_KEY` | `service_role` secret. **Server-only**: the booking API uses it to price bookings from the database and store receipts. Never prefix it with `NEXT_PUBLIC_`. |

Voice assistant (optional):

| Key | What it is |
| --- | --- |
| `GEMINI_API_KEY` | Google Gemini API key from [Google AI Studio](https://aistudio.google.com/apikey). **Server-only**, never prefix with `NEXT_PUBLIC_`. Without it, the assistant button still appears but says it isn't set up. |
| `GEMINI_MODEL` | Optional. Tried first for every request. Otherwise the assistant tries `gemini-2.5-flash`, `gemini-3.5-flash`, `gemini-2.5-flash-lite`, `gemini-3.6-flash`, and translation starts with `gemini-2.5-flash-lite`. These are fast and have bigger free quotas. If one model is missing or out of quota (429), the next one is used. |

Optional keys (they have defaults): `NEXT_PUBLIC_PAYMENT_ACCOUNT_TITLE`, `NEXT_PUBLIC_PAYMENT_IBAN`, `NEXT_PUBLIC_PAYMENT_RAAST_ID`, `NEXT_PUBLIC_WHATSAPP_NUMBER`.

> **Offline dev:** without Supabase keys, the public site still runs on the bundled sample data. Booking, custom requests, login and admin show a "not configured" message instead.

## 3. Run it

```bash
npm install
npm run dev        # http://localhost:3000
npm run build && npm start
```

## 4. Make yourself an admin

1. Sign up at `/login` → **Create an account**, and confirm your email if confirmation is on.
2. In Supabase **SQL Editor**, run:

   ```sql
   update public.profiles
      set role = 'admin'
    where id = (select id from auth.users where email = 'you@example.com');
   ```

3. Sign in again and open `/admin`.

A database trigger stops members from changing their own role. Roles can only be changed from the SQL editor, the service role, or by an existing admin.

## How it works

- **Currency:** `/api/rates` fetches live PKR rates from open.er-api.com and caches them for an hour. If that fails, it uses the static rates in `lib/currency.ts`. Prices are stored in PKR and converted in the browser. The selected language and currency are saved in `localStorage`. The language picker sets `<html lang>`; the page text is not translated.
- **Booking flow:** the trip modal posts to `/api/bookings`. The server checks the input, takes the price and seat count from the database, uploads the receipt to the private `payment-proofs` bucket, and inserts a `pending_verification` booking. Booking codes come from a sequence: `WILD-1001`, `WILD-1002`, …
- **Seat accounting:** seats are only taken when an admin **approves** a payment. `approve_booking` / `reject_booking` / `set_booking_status` are `SECURITY DEFINER` RPCs that lock the booking and trip rows. Approving subtracts `seats_booked` from `trips.seats_left` and fails if not enough seats are left. Moving an approved booking to rejected, refunded or pending gives the seats back.
- **Receipts:** `bookings.payment_proof_url` stores the storage path, not a public URL. Admins see receipts through 10-minute signed URLs.
- **Revenue:** `bookings.amount_pkr` (an extra column next to `amount_paid`) stores the PKR total, so revenue KPIs don't depend on exchange rates.
- **Caching:** public pages revalidate every 60 seconds. Admin edits also call a server action that clears the cache right away.

## Project layout

```
app/
  (site)/          public pages (navbar + footer layout)
  admin/           admin portal (role-gated layout, sidebar)
  api/             rates, bookings, custom-requests
components/        public UI (Navbar, LocaleModal, TripDetailModal, …)
components/admin/  admin UI (TripForm, BookingsManager, …)
lib/               types, currency, rates, Supabase clients, data access
supabase/          schema.sql, seed.sql
middleware.ts      session refresh + /admin sign-in redirect
```
