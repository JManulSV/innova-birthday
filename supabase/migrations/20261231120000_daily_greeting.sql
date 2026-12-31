-- Daily greeting (SPEC 13).
-- email_log refuses a second successful daily send of the same client and
-- birthday. Failed attempts are not limited, so each one keeps its row.
-- The policies of email_log and holidays do not change.

create unique index email_log_daily_uniq
  on email_log (client_id, target_date)
  where type = 'daily' and status = 'sent';

-- The scheduled task has no user session, so it reads holidays with the
-- service role. service_role skips RLS but still needs the privilege, and only
-- to read.
grant select on public.holidays to service_role;
