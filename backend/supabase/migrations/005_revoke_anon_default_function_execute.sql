-- Do not automatically expose newly created application RPCs to client roles.
-- Existing functions keep their explicitly reviewed grants.
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
  REVOKE EXECUTE ON FUNCTIONS FROM anon, authenticated;
