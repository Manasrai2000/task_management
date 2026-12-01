-- Optional PostgreSQL Row-Level Security (RLS) defense-in-depth policies.
-- Apply manually when ready to enforce DB-level tenant isolation alongside PrismaService.withTenant().

ALTER TABLE company_memberships ENABLE ROW LEVEL SECURITY;
ALTER TABLE projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE task_extensions ENABLE ROW LEVEL SECURITY;
ALTER TABLE task_blocks ENABLE ROW LEVEL SECURITY;
ALTER TABLE task_comments ENABLE ROW LEVEL SECURITY;
ALTER TABLE task_delay_reasons ENABLE ROW LEVEL SECURITY;
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;

DO $$
DECLARE
  tbl TEXT;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'company_memberships',
    'projects',
    'tasks',
    'task_extensions',
    'task_blocks',
    'task_comments',
    'task_delay_reasons',
    'notifications'
  ]
  LOOP
    EXECUTE format(
      'DROP POLICY IF EXISTS tenant_isolation_policy ON %I;
       CREATE POLICY tenant_isolation_policy ON %I
       USING (
         current_setting(''app.current_company_id'', true) IS NULL
         OR current_setting(''app.current_company_id'', true) = ''''
         OR company_id = current_setting(''app.current_company_id'', true)
       );',
      tbl, tbl
    );
  END LOOP;
END $$;
