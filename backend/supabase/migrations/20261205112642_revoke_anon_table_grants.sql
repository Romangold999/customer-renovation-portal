-- Tighten anonymous access to the portal's application tables.
-- RLS remains the row-level boundary for authenticated users; anon needs no
-- direct table or sequence privileges because the portal requires sign-in.
revoke all privileges on all tables in schema public from anon;
revoke all privileges on all sequences in schema public from anon;

-- Keep future tables/sequences created by the migration owner closed to anon.
alter default privileges for role postgres in schema public
  revoke all privileges on tables from anon;
alter default privileges for role postgres in schema public
  revoke all privileges on sequences from anon;
