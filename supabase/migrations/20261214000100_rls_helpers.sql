-- RLS helper functions.
--
-- auth.users links to public.engineers by email OR gmail (no uuid FK), so policies need
-- a lookup into engineers. These functions are SECURITY DEFINER: they run as their owner
-- and bypass RLS on engineers, so a policy on engineers that calls them cannot recurse.
-- search_path is pinned to '' (all names schema-qualified) so they can't be hijacked.
--
-- The email comes from auth.users (not the JWT) so it is correct immediately after
-- /api/user/update-profile switches a user's auth email to their gmail.
--
-- Named app_* on purpose: a public.is_admin() already exists in the live database and
-- may be used by get_active_sessions/revoke_session or old policies; it is left untouched.
--
-- Rollback: drop function public.app_current_email(), public.app_current_role(), public.app_current_allowed_years();
-- (only after rolling back the policy migrations that use them)

begin;

-- Email of the signed-in auth user (null when not signed in)
create or replace function public.app_current_email()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select lower(u.email) from auth.users u where u.id = auth.uid()
$$;

-- Role ('admin' | 'manager' | 'engineer' | 'visitor') of the signed-in user's engineers row,
-- or null when there is no matching row. Prefers the row whose official email matches.
create or replace function public.app_current_role()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select e.role
  from public.engineers e
  where lower(e.email) = public.app_current_email()
     or lower(e.gmail) = public.app_current_email()
  order by (lower(e.email) = public.app_current_email()) desc nulls last
  limit 1
$$;

-- allowed_years of the signed-in user's engineers row.
-- null or '{}' = all years, '{NONE}' = no access, otherwise a list like '{2025-26}'.
create or replace function public.app_current_allowed_years()
returns text[]
language sql
stable
security definer
set search_path = ''
as $$
  select e.allowed_years
  from public.engineers e
  where lower(e.email) = public.app_current_email()
     or lower(e.gmail) = public.app_current_email()
  order by (lower(e.email) = public.app_current_email()) desc nulls last
  limit 1
$$;

-- Only signed-in users may call these (policies are evaluated as the calling role).
revoke execute on function public.app_current_email() from public, anon;
revoke execute on function public.app_current_role() from public, anon;
revoke execute on function public.app_current_allowed_years() from public, anon;
grant execute on function public.app_current_email() to authenticated;
grant execute on function public.app_current_role() to authenticated;
grant execute on function public.app_current_allowed_years() to authenticated;

commit;
