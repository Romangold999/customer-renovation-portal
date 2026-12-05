# Backend setup

This folder contains the first Supabase database migration and the customer-invitation Edge Function.

## What it creates

- Master-owned projects and linked customer accounts.
- Per-project stages, expenses, estimate versions/items, photo reports and activity history.
- A private Storage bucket for project photos.
- Row Level Security: customers can read only projects they were invited to; only project owners can change project data.
- One-time, email-bound invitation links. Only a SHA-256 token hash is stored in the database.

## Setup

1. Create a Supabase project in the account that will own the service.
2. Run `supabase/schema.sql` in the Supabase SQL Editor.
3. Deploy `supabase/functions/create-project-invitation/index.ts` as an Edge Function with JWT verification enabled.
4. Set Edge Function secrets: `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, and `PORTAL_APP_URL`.
5. Enable Email authentication. A customer must sign in with the same email address to which the invitation was issued, then the app calls `accept_project_invitation(token)`.
6. Configure the web app with the project URL and anon/public key. Never put the service-role key in the APK or browser code.
7. Test access from the networks customers will actually use. A successful connection from one device/network does not prove availability from every region.

The invitation function returns a one-time URL for the master to share with the customer. It does not send an email itself.

## Current status

The schema and Edge Function are prepared locally, but are **not deployed or connected** to a live Supabase project. The current front end still uses local demo storage; real accounts, cloud sync, and cloud photo uploads are not active until a Supabase project is configured and end-to-end tested.
