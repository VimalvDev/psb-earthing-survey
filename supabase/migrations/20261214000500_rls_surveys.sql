-- RLS for public.surveys (1,331 inspection reports).
--
-- Today: anon sees 0 rows (RLS already on with unknown policies — see inspect script).
-- After:
--   SELECT  signed-in users with an engineers row, scoped by their allowed_years
--           (same rule the UI already applies client-side, now enforced in the database):
--             admin                    → all rows
--             allowed_years null / {}  → all rows
--             allowed_years {NONE}     → no rows
--             otherwise                → rows whose financial_year is in the list
--   INSERT  only the path POST /api/surveys uses for non-admins (it runs as the signed-in
--           user): role admin/manager/engineer (never visitor), surveyor_email must be the
--           caller's own auth email. Admin inserts use the service role and bypass RLS.
--   UPDATE / DELETE  no policies: browser denied. Edits and deletes go through
--           /api/surveys/[id] and /api/surveys/bulk-delete (admin-checked, service role).
--
-- Rollback (1 line): alter table public.surveys disable row level security;
--   NOTE: today anon sees 0 surveys; disabling RLS would make surveys readable by anon.
--   Prefer recreating the saved policies from the inspect output instead.

begin;

-- Start from a known state: drop every existing policy on this table (saved first via
-- supabase/inspect_current_rls.sql). Permissive policies are OR-ed together, so any old
-- "allow all" policy left in place would silently cancel the ones below.
do $$
declare p record;
begin
  for p in select policyname from pg_policies where schemaname = 'public' and tablename = 'surveys' loop
    execute format('drop policy %I on public.surveys', p.policyname);
  end loop;
end $$;

create policy "surveys_select_by_allowed_years"
  on public.surveys for select
  to authenticated
  using (
    (select public.app_current_role()) is not null
    and (
      (select public.app_current_role()) = 'admin'
      or coalesce(cardinality((select public.app_current_allowed_years())), 0) = 0
      or financial_year = any (coalesce((select public.app_current_allowed_years()), '{}'::text[]))
    )
  );

create policy "surveys_insert_own"
  on public.surveys for insert
  to authenticated
  with check (
    (select public.app_current_role()) in ('admin', 'manager', 'engineer')
    and lower(surveyor_email) = (select public.app_current_email())
  );

-- No update/delete policies: denied for anon and authenticated.

alter table public.surveys enable row level security;

commit;
