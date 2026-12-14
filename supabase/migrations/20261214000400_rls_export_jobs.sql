-- RLS for public.export_jobs (not referenced anywhere in the app or scripts).
--
-- Today: GRANTs are already revoked — even the service role gets "permission denied".
-- After: RLS on with no policies = deny-all for anon and authenticated, so it stays closed
--        even if someone later re-grants the table. Run as the table owner (SQL editor).
--
-- Rollback (1 line): alter table public.export_jobs disable row level security;

begin;

-- Start from a known state: drop every existing policy on this table (saved first via
-- supabase/inspect_current_rls.sql). Permissive policies are OR-ed together, so any old
-- "allow all" policy left in place would silently cancel the ones below.
do $$
declare p record;
begin
  for p in select policyname from pg_policies where schemaname = 'public' and tablename = 'export_jobs' loop
    execute format('drop policy %I on public.export_jobs', p.policyname);
  end loop;
end $$;

-- Intentionally no policies.

alter table public.export_jobs enable row level security;

commit;
