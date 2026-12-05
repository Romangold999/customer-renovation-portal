# Backend rollout notes

## Remote Supabase state (verified 2026-12-05)

Project `remont-ryadom-master` (`stfeuknazjvanhbhbopp`) has four migrations applied:

1. `001_initial_schema.sql`
2. `002_access_codes.sql`
3. `003_function_privileges.sql`
4. `20261205112642_revoke_anon_table_grants.sql`

Read-only verification confirmed 12 public application tables, RLS enabled on all 12, and the private `project-reports` Storage bucket. Function EXECUTE privileges and Storage object policies were also inspected. No Edge Functions have been deployed.

## Security findings still requiring action

The effective privilege audit found that PostgreSQL `anon` had table privileges (SELECT/INSERT/UPDATE/DELETE) on most public application tables, while the row policies were scoped to `authenticated`. No permissive anon RLS policies were found, so this was excessive privilege rather than proof of anonymous row access. Migration `20261205112642_revoke_anon_table_grants.sql` has been applied through the Supabase Management API and recorded in migration history. Verification confirms `anon` has no SELECT/INSERT/UPDATE/DELETE rights on any of the 12 application tables and no privileges on the application sequence; RLS remains enabled on all 12 tables. `authenticated` table grants remain unchanged, except `project_access_codes`, which remains closed to direct table access. The migration closes future table/sequence defaults for objects created by `postgres`.

The `project_access_codes` table has no table privileges for `anon` or `authenticated`; access is mediated by security-definer RPCs. The audited application RPCs are executable by authenticated users only (apart from postgres/service_role); trigger functions are not executable by client roles. Security-definer functions have pinned search paths. However, the default ACL audit found that future public functions created by `postgres` would automatically receive EXECUTE for both `anon` and `authenticated`. Existing application functions are currently safe, but this default should be tightened. A proposed migration, `005_revoke_anon_default_function_execute.sql`, now revokes those future default grants; it is committed to source but NOT applied to the remote database and requires separate explicit approval. Platform default ACL entries belonging to `supabase_admin` and system schemas were left untouched; the 12 application tables are owned by `postgres`.

## Client source integration

The web and Android entry points load the Supabase SDK, `portal-cloud.js`, and `cloud-auth-ui.js`. The cloud path supports email/password registration and sign-in, customer claim of a 32-character access code, master project creation, access-code issuance, stage creation/status updates, expense entry, estimate creation, and photo report uploads to the private bucket.

The customer cloud view now retrieves estimate line items and displays calculated totals. It also retrieves report-file metadata and generates short-lived signed URLs for private photos. The Android copies of the cloud adapter and auth UI must remain byte-for-byte identical to their root counterparts.

The original demo interface remains separate and localStorage-based. The cloud UI is a distinct authenticated workspace; adding the SDK and adapter does not automatically migrate demo records or make the legacy localStorage screens cloud-synced. Do not describe the portal as production-ready until both account roles have been tested end-to-end.

## Remaining before production

- Explicitly approve and apply `005_revoke_anon_default_function_execute.sql` to prevent future public RPCs created by `postgres` from receiving automatic client EXECUTE grants.
- Register the intended master account, then assign its `profiles.role = 'master'` through a trusted administrator path after verifying the exact auth user. There is intentionally no client-side role-escalation or public bootstrap RPC.
- Configure and test Supabase Auth email confirmation and redirect URLs for the actual portal origin.
- Test separate master and customer accounts/devices, including RLS, access-code expiry/revocation, estimate visibility, and private signed photo access.
- Add robust loading/error/offline states and production UI polish.
- Keep the demo flow clearly separated from cloud data. Never put the service-role key in browser or Android assets.
