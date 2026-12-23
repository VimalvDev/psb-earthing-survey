-- Which section a report belongs to: AMC Reports or Installation Report.
-- Every existing report becomes 'amc' through the default. Safe to run before deploying:
-- the older app version ignores this column.
--
-- branches.branch_category no longer drives anything (all branches are one AMC list). Its old
-- values are kept as history; the default lets new branches be added without it.

begin;

alter table public.surveys
  add column if not exists report_type text not null default 'amc'
  check (report_type in ('amc', 'installation'));

alter table public.branches alter column branch_category set default 'existing_amc';

commit;

notify pgrst, 'reload schema';
