-- Storage policies (storage.objects) for the app's two buckets.
--
-- survey-photos (public bucket)
--   Today: anon can list the bucket's files.
--   Reads: the app only uses public URLs (/object/public/...), which do not go through
--          these policies, so photos keep displaying for everyone with the link.
--   Writes: the browser uploads with upsert: true (PhotoCapture.tsx, EditScheduleModal.tsx);
--          Storage requires INSERT + SELECT + UPDATE for an upsert. Allowed for signed-in
--          admin/manager/engineer only (not visitors, not anon).
--   Deletes: none from the browser; the survey delete API routes use the service role.
--
-- schedules (public bucket)
--   No policies: written only by /api/admin/save-branches (service role); read via its
--   public URL. NOTE: being a public bucket, schedule.xlsx (branch addresses) stays readable
--   by anyone who has the URL. Making it private needs a code change (signed URLs) — later pass.
--
-- report-pdfs (private, unused by the app) is left untouched.
--
-- Rollback (1 line): drop policy "survey_photos_select_authenticated" on storage.objects; drop policy "survey_photos_insert_staff" on storage.objects; drop policy "survey_photos_update_staff" on storage.objects;
--   (then recreate any old storage policies from the inspect output)

begin;

-- Drop existing policies that mention either bucket. Policies that don't name a bucket
-- (e.g. a blanket "authenticated can do anything") are NOT dropped automatically because they
-- may also cover report-pdfs; they are listed as a NOTICE so you can review them.
do $$
declare p record;
begin
  for p in
    select policyname from pg_policies
    where schemaname = 'storage' and tablename = 'objects'
      and (coalesce(qual, '') || coalesce(with_check, '')) ~ '(survey-photos|schedules)'
  loop
    execute format('drop policy %I on storage.objects', p.policyname);
  end loop;

  for p in
    select policyname, roles, cmd from pg_policies
    where schemaname = 'storage' and tablename = 'objects'
  loop
    raise notice 'storage.objects policy still present: % (cmd=%, roles=%)', p.policyname, p.cmd, p.roles;
  end loop;
end $$;

create policy "survey_photos_select_authenticated"
  on storage.objects for select
  to authenticated
  using (bucket_id = 'survey-photos');

create policy "survey_photos_insert_staff"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'survey-photos'
    and (select public.app_current_role()) in ('admin', 'manager', 'engineer')
  );

create policy "survey_photos_update_staff"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'survey-photos'
    and (select public.app_current_role()) in ('admin', 'manager', 'engineer')
  )
  with check (
    bucket_id = 'survey-photos'
    and (select public.app_current_role()) in ('admin', 'manager', 'engineer')
  );

-- storage.objects already has RLS enabled by Supabase; nothing to enable here.

commit;
