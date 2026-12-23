-- Text settings of the greeting of each template (SPEC 07).
-- Null means "not configured yet": such a template makes no greetings until
-- its texts are saved. The existing policies and table privileges of
-- templates (SPEC 06) already cover the new column, so nothing else changes.

-- Text settings of the greeting. Null means "not configured yet".
alter table templates add column config jsonb
  check (config is null or jsonb_typeof(config) = 'object');
