-- Weekly and monthly summaries (SPEC 10).
-- email_log records which period each summary covers, and refuses a second
-- successful send of the same summary. Failed attempts are not limited, so
-- each one keeps its row. The policies of email_log do not change.

alter table email_log
  add column period_start date,             -- weekly (Monday) and monthly (day 1)
  add constraint email_log_period_check
    check (type not in ('weekly', 'monthly') or period_start is not null);

create unique index email_log_summary_uniq
  on email_log (type, period_start)
  where type in ('weekly', 'monthly') and status = 'sent';

-- The scheduled task has no user session, so it reads with the service role.
-- service_role skips RLS but still needs the privilege, and only to read.
grant select on public.clients, public.internal_companies,
  public.client_companies, public.templates to service_role;
