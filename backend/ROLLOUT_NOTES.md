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

## Authentication and portal work still required

The current customer screen accepts a short local demo code. The backend access-code RPC requires an authenticated Supabase user and a high-entropy code (at least 24 characters; generated codes are 32 hexadecimal characters). These are different flows and must not be wired together by simply sending the existing short code to the RPC.

Before enabling production use, the client still needs:
- Supabase Auth sign-in/session handling for both master and customer.
- A master-only project creation flow and server-generated access-code issuance.
- A customer sign-in step followed by `claim_project_access_code` (or a consistently implemented email invitation flow).
- Cloud CRUD for projects, stages, expenses, estimates, reports, and activity.
- Real file uploads to the private `project-reports` bucket, with database metadata saved only after successful upload.
- UI states for expired/revoked codes, auth expiry, offline mode, and upload failures.

Keep the existing visual layout intact while implementing these behaviors. Until these steps are complete and tested with two separate accounts/devices, the portal must continue to be labelled as demo/local mode.
