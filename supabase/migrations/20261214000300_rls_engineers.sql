-- RLS for public.engineers (user profiles: email, gmail, mobile, role, allowed_years).
--
-- Today: anon (not signed in) can read all 10 profiles, including emails and phone numbers.
-- After: signed-in users can read all profiles. The dashboard needs this for the surveyor
--        dropdown (SurveyorSection, select *), record detail surveyor lookup, schedule editor,
--        the admin user list/activity card, Settings and the current-user hook.
--        No one can write from the browser: role/allowed_years go through
--        /api/admin/update-user, profile edits through /api/user/update-profile, user
--        create/delete and heartbeat through their API routes — all service role.
--        The pre-login emp_id → email lookup moved server-side in Pass 1, so anon needs nothing.
--
-- No recursion: these policies don't call the app_* helpers, and the helpers are
-- SECURITY DEFINER (bypass RLS) anyway.
--
-- Rollback (1 line): alter table public.engineers disable row level security;

begin;

-- Start from a known state: drop every existing policy on this table (saved first via
-- supabase/inspect_current_rls.sql). Permissive policies are OR-ed together, so any old
-- "allow all" policy left in place would silently cancel the ones below.
do $$
declare p record;
begin
  for p in select policyname from pg_policies where schemaname = 'public' and tablename = 'engineers' loop
    execute format('drop policy %I on public.engineers', p.policyname);
  end loop;
end $$;

create policy "engineers_select_authenticated"
  on public.engineers for select
  to authenticated
  using (true);

-- No insert/update/delete policies: denied for anon and authenticated.

alter table public.engineers enable row level security;

commit;
