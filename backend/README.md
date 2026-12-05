# Renovation Portal — Supabase backend

This document describes the **current connected Supabase implementation**. Historical setup notes for the earlier invitation-link / Edge Function prototype are not the active deployment path.

For the verified database rollout and outstanding production requirements, see [ROLLOUT_NOTES.md](ROLLOUT_NOTES.md).

## Current Supabase project

- Project reference: `stfeuknazjvanhbhbopp`
- Browser configuration uses the Supabase project URL and a publishable key in `supabase-config.js`.
- The publishable key is intended for browser use. **Never place a Supabase service-role key or other secret in browser code, Android assets, or the published `dist/` directory.**

## Current application architecture

The web and Android entry points load the Supabase SDK, `portal-cloud.js`, and `cloud-auth-ui.js`.

The cloud adapter supports:
- Email/password registration and sign-in.
- Customer access-code claim through the `claim_project_access_code` RPC.
- Master project creation and access-code issuance.
- Project stages and status updates.
- Expenses and estimate versions with line items.
- Photo report uploads to the private `project-reports` Storage bucket.
- Short-lived signed URLs for private report photos.

The Android copies of the cloud adapter and auth UI must remain byte-for-byte identical to their root counterparts.

The legacy demo interface remains separate and uses browser local storage. Its records do not automatically migrate to Supabase and are not cloud-synchronized. Do not describe the portal as production-ready until both master and customer roles have passed end-to-end testing.

## Verified database security state

As recorded in [ROLLOUT_NOTES.md](ROLLOUT_NOTES.md), migrations 001–004 are applied. Row Level Security is enabled on all 12 application tables; the `anon` role has no direct table or application-sequence privileges; `project_access_codes` is accessed through security-definer RPCs; and the `project-reports` bucket is private.

Migration `005_revoke_anon_default_function_execute.sql` is present in source but **has not been applied**. It requires separate explicit approval. Do not apply it automatically.

## Remaining before production

1. Explicitly approve and apply migration 005 to tighten default EXECUTE grants for future public functions.
2. Register the intended master account and assign its master role only through a trusted administrator path after verifying the exact auth user.
3. Configure and test Supabase Auth email confirmation and redirect URLs for the final hosting origin.
4. Test separate master and customer accounts/devices, RLS boundaries, access-code expiry/revocation, estimates, and private photo access.
5. Improve loading, error, and offline states; keep demo data clearly separated from cloud data.

No service-role key belongs in this repository's public frontend or Android assets.
