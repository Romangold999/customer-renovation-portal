# Backend rollout notes

## Current state

The Supabase project exists, but its remote database is still empty: no application tables, migrations, storage buckets, or deployed Edge Functions were found during the read-only inspection on 2026-12-05. The portal UI still runs on per-device localStorage. Do not treat the presence of `supabase-config.js` as a completed integration.

## SQL application order

For a fresh project, apply these files in order in the Supabase SQL Editor:

1. `backend/supabase/schema.sql`
2. `backend/supabase/002_access_codes.sql`
3. `backend/supabase/migrations/003_function_privileges.sql`

The third file tightens EXECUTE privileges after all functions exist. It is not a substitute for reviewing RLS policies or testing with separate master and customer accounts.

## First master account

New profiles are created with role `customer`. The current SQL deliberately has no public/client-side role-escalation or bootstrap RPC. After the intended master account has signed up, assign `profiles.role = 'master'` once through a trusted administrator path (for example, the Supabase SQL Editor after verifying the exact auth user). Never let the browser set its own role and never put the service-role key in the app.

## Current client integration (source code only)

The web and Android WebView entry pages now load the Supabase SDK, `portal-cloud.js`, and `cloud-auth-ui.js`. The cloud path supports email/password sign-up and sign-in, customer claim of a 32-character access code, master project creation, one-time code issuance, stage creation/status updates, expense entry, estimate creation, and photo report uploads to the private bucket. The customer cloud screen reads project stages, expenses, estimate headers, and report descriptions.

The existing demo path remains separate and localStorage-based. The cloud UI does not silently migrate demo/localStorage records into the database. The Android assets mirror the cloud scripts and config. JavaScript syntax was checked for both web and Android script sets.

## Remaining before production

- Apply the SQL files in Supabase only after explicit approval; remote DB is still empty.
- Assign the intended first master profile role through a trusted administrator path after that user signs up.
- Configure and test Supabase Auth email confirmation/redirect URLs for the actual portal origin.
- Test two separate accounts and devices end-to-end, including RLS, code expiry/revocation, and private storage access.
- Add customer-visible signed photo links and richer estimate item display; currently the customer view lists estimate versions and report descriptions.
- Add robust loading/error/offline states and production UI polish.

Keep the existing demo flow clearly separated. Do not describe the cloud path as production-ready until the remote schema is applied and the two-account tests pass.
