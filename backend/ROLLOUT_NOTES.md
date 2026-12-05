# Backend rollout notes

## Remote Supabase state (verified 2026-12-05)

Project `remont-ryadom-master` (`stfeuknazjvanhbhbopp`) has the three tracked migrations applied:

1. `001_initial_schema.sql`
2. `002_access_codes.sql`
3. `003_function_privileges.sql`
4. `004_revoke_anon_table_grants.sql` — prepared but pending explicit approval; not applied

Read-only verification confirmed 12 public application tables, RLS enabled on all 12, and the private `project-reports` Storage bucket. Function EXECUTE privileges and Storage object policies were also inspected. No Edge Functions have been deployed.

## Security findings still requiring action

The effective privilege audit found that PostgreSQL `anon` has table privileges (SELECT/INSERT/UPDATE/DELETE) on most public application tables, while the row policies are scoped to `authenticated`. No permissive anon RLS policies were found, so this is excessive privilege rather than proof of anonymous row access. A proposed migration, `004_revoke_anon_table_grants.sql`, now revokes anon table/sequence privileges and closes default grants for future objects created by `postgres`. It is only committed to source; it has NOT been applied to the remote database and requires explicit approval.

The `project_access_codes` table has no table privileges for `anon` or `authenticated`; access is mediated by security-definer RPCs. The audited RPCs are executable by authenticated users only (apart from postgres/service_role). Trigger functions are not executable by client roles. Security-definer functions have pinned search paths.

## Client source integration

The web and Android entry points load the Supabase SDK, `portal-cloud.js`, and `cloud-auth-ui.js`. The cloud path supports email/password registration and sign-in, customer claim of a 32-character access code, master project creation, access-code issuance, stage creation/status updates, expense entry, estimate creation, and photo report uploads to the private bucket.

The customer cloud view now retrieves estimate line items and displays calculated totals. It also retrieves report-file metadata and generates short-lived signed URLs for private photos. The Android copies of the cloud adapter and auth UI must remain byte-for-byte identical to their root counterparts.

The original demo interface remains separate and localStorage-based. The cloud UI is a distinct authenticated workspace; adding the SDK and adapter does not automatically migrate demo records or make the legacy localStorage screens cloud-synced. Do not describe the portal as production-ready until both account roles have been tested end-to-end.

## Remaining before production

- Review and explicitly approve a least-privilege migration for the excessive `anon` table grants; do not make a remote change without approval.
- Register the intended master account, then assign its `profiles.role = 'master'` through a trusted administrator path after verifying the exact auth user. There is intentionally no client-side role-escalation or public bootstrap RPC.
- Configure and test Supabase Auth email confirmation and redirect URLs for the actual portal origin.
- Test separate master and customer accounts/devices, including RLS, access-code expiry/revocation, estimate visibility, and private signed photo access.
- Add robust loading/error/offline states and production UI polish.
- Keep the demo flow clearly separated from cloud data. Never put the service-role key in browser or Android assets.
