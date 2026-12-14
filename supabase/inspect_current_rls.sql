-- READ-ONLY. Run this in the Supabase SQL editor BEFORE applying the RLS migrations and
-- save the output: the migrations drop every existing policy on these tables, and this is
-- your record of what was there (to recreate any of it if needed).

-- 1. RLS on/off per table
select c.relname as table_name, c.relrowsecurity as rls_enabled, c.relforcerowsecurity as rls_forced
from pg_class c join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public' and c.relname in ('branches', 'engineers', 'export_jobs', 'surveys');

-- 2. Existing policies on the 4 tables and on storage.objects
select schemaname, tablename, policyname, permissive, roles, cmd, qual, with_check
from pg_policies
where (schemaname = 'public' and tablename in ('branches', 'engineers', 'export_jobs', 'surveys'))
   or (schemaname = 'storage' and tablename = 'objects')
order by schemaname, tablename, policyname;

-- 3. Existing helper/RPC functions the app or old policies may depend on
select p.proname, p.prosecdef as security_definer, pg_get_functiondef(p.oid) as definition
from pg_proc p join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public' and p.proname in ('is_admin', 'get_active_sessions', 'revoke_session');

-- 4. Table-level grants (RLS only matters where a role has a grant)
select table_name, grantee, string_agg(privilege_type, ', ' order by privilege_type) as privileges
from information_schema.role_table_grants
where table_schema = 'public' and table_name in ('branches', 'engineers', 'export_jobs', 'surveys')
  and grantee in ('anon', 'authenticated', 'service_role')
group by table_name, grantee order by table_name, grantee;
