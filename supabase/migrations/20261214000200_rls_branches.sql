-- RLS for public.branches (master list of 1,812 branches).
--
-- Today: anon (not signed in) can read every row.
-- After: signed-in users can read all branches (survey branch lookup, summary coverage,
--        Excel export, schedule editor, and every `branches!inner(...)` join in Records —
--        an embedded join is filtered by this table's RLS too, so this read is required).
--        No one can write from the browser; writes go through /api/admin/save-branches
--        (admin-checked, service role, which bypasses RLS).
--
-- Rollback (1 line): alter table public.branches disable row level security;

begin;

-- Start from a known state: drop every existing policy on this table (saved first via
-- supabase/inspect_current_rls.sql). Permissive policies are OR-ed together, so any old
-- "allow all" policy left in place would silently cancel the ones below.
do $$
declare p record;
begin
  for p in select policyname from pg_policies where schemaname = 'public' and tablename = 'branches' loop
    execute format('drop policy %I on public.branches', p.policyname);
  end loop;
end $$;

create policy "branches_select_authenticated"
  on public.branches for select
  to authenticated
  using (true);

-- No insert/update/delete policies: denied for anon and authenticated.

alter table public.branches enable row level security;

commit;
