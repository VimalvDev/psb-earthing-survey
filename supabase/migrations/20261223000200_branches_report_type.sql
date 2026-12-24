-- Which list a branch belongs to: AMC (the existing 1,812) or New Implementation, plus the
-- purchase order details that only New Implementation branches have.
-- Every existing branch becomes 'amc' through the default.
--
-- RUN THIS BEFORE DEPLOYING: the survey form's branch lookup reads these columns.
-- Also clears the old branch_category = 'new_installation' tag from the 202 AMC branches that
-- still carry it. No code reads that column. This part is not undone by the rollback.
--
-- Rollback: alter table public.branches drop column report_type, drop column po_no, drop column po_date;

begin;

alter table public.branches
  add column if not exists report_type text not null default 'amc'
    check (report_type in ('amc', 'installation')),
  add column if not exists po_no text,
  add column if not exists po_date date;

update public.branches set branch_category = 'existing_amc' where branch_category = 'new_installation';

commit;

notify pgrst, 'reload schema';
