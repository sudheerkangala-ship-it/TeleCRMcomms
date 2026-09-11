-- =========================================================
-- Extensions & High-Performance Indexes for Scale (3M Rows)
-- =========================================================

CREATE EXTENSION IF NOT EXISTS "pg_trgm";
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- GIN Indexes for Array & JSONB Search
CREATE INDEX IF NOT EXISTS idx_contacts_tags_gin ON contacts USING gin (tags);
CREATE INDEX IF NOT EXISTS idx_contacts_custom_fields_gin ON contacts USING gin (custom_fields);
CREATE INDEX IF NOT EXISTS idx_companies_product_categories_gin ON companies USING gin (product_categories);

-- Trigram Fuzzy Indexes for fast autocomplete & deduplication
CREATE INDEX IF NOT EXISTS idx_contacts_name_trgm ON contacts USING gin ((first_name || ' ' || last_name) gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_companies_name_trgm ON companies USING gin (name gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_companies_normalised_name_trgm ON companies USING gin (normalised_name gin_trgm_ops);

-- =========================================================
-- Helper Functions for Supabase Auth Context
-- =========================================================

CREATE OR REPLACE FUNCTION get_auth_role()
RETURNS text AS $$
DECLARE
  current_role text;
BEGIN
  -- Check user metadata or fallback to users table
  SELECT role::text INTO current_role
  FROM users
  WHERE id = auth.uid();
  
  RETURN COALESCE(current_role, 'viewer');
END;
$$ LANGUAGE plpgsql SECURITY DEFINER STABLE;

CREATE OR REPLACE FUNCTION get_auth_team_id()
RETURNS uuid AS $$
DECLARE
  team_id_val uuid;
BEGIN
  SELECT team_id INTO team_id_val
  FROM users
  WHERE id = auth.uid();
  
  RETURN team_id_val;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER STABLE;

-- =========================================================
-- Enable Row Level Security (RLS) on All Tables
-- =========================================================

ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE teams ENABLE ROW LEVEL SECURITY;
ALTER TABLE companies ENABLE ROW LEVEL SECURITY;
ALTER TABLE contacts ENABLE ROW LEVEL SECURITY;
ALTER TABLE platform_status ENABLE ROW LEVEL SECURITY;
ALTER TABLE call_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE dispositions ENABLE ROW LEVEL SECURITY;
ALTER TABLE follow_ups ENABLE ROW LEVEL SECURITY;
ALTER TABLE templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE message_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE segments ENABLE ROW LEVEL SECURITY;
ALTER TABLE campaigns ENABLE ROW LEVEL SECURITY;
ALTER TABLE import_batches ENABLE ROW LEVEL SECURITY;
ALTER TABLE contact_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE suppression_list ENABLE ROW LEVEL SECURITY;
ALTER TABLE activity_log ENABLE ROW LEVEL SECURITY;
ALTER TABLE jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE integration_credentials ENABLE ROW LEVEL SECURITY;
ALTER TABLE system_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE webhook_deliveries ENABLE ROW LEVEL SECURITY;

-- =========================================================
-- RLS Policies: USERS & TEAMS
-- =========================================================

-- All authenticated users can view active team members; Admins & Managers can manage
CREATE POLICY "users_select_policy" ON users
  FOR SELECT TO authenticated
  USING (true);

CREATE POLICY "users_admin_all" ON users
  FOR ALL TO authenticated
  USING (get_auth_role() = 'admin')
  WITH CHECK (get_auth_role() = 'admin');

CREATE POLICY "teams_select_policy" ON teams
  FOR SELECT TO authenticated
  USING (true);

CREATE POLICY "teams_admin_manage" ON teams
  FOR ALL TO authenticated
  USING (get_auth_role() IN ('admin', 'manager'))
  WITH CHECK (get_auth_role() IN ('admin', 'manager'));

-- =========================================================
-- RLS Policies: CONTACTS (Strict Isolation by Role)
-- =========================================================

-- Admin & Manager: full visibility
-- Team Lead: contacts owned by team members
-- Caller: only contacts where owner_id = auth.uid()
-- Viewer: no contact-level access
CREATE POLICY "contacts_select_policy" ON contacts
  FOR SELECT TO authenticated
  USING (
    deleted_at IS NULL AND (
      get_auth_role() IN ('admin', 'manager')
      OR (
        get_auth_role() = 'team_lead'
        AND owner_id IN (SELECT id FROM users WHERE team_id = get_auth_team_id())
      )
      OR (
        get_auth_role() = 'caller'
        AND owner_id = auth.uid()
      )
    )
  );

CREATE POLICY "contacts_insert_policy" ON contacts
  FOR INSERT TO authenticated
  WITH CHECK (
    get_auth_role() IN ('admin', 'manager')
    OR (
      get_auth_role() = 'caller'
      AND (owner_id IS NULL OR owner_id = auth.uid())
    )
  );

CREATE POLICY "contacts_update_policy" ON contacts
  FOR UPDATE TO authenticated
  USING (
    get_auth_role() IN ('admin', 'manager')
    OR (
      get_auth_role() = 'team_lead'
      AND owner_id IN (SELECT id FROM users WHERE team_id = get_auth_team_id())
    )
    OR (
      get_auth_role() = 'caller'
      AND owner_id = auth.uid()
    )
  )
  WITH CHECK (
    get_auth_role() IN ('admin', 'manager')
    OR (
      get_auth_role() = 'caller'
      AND owner_id = auth.uid()
    )
  );

CREATE POLICY "contacts_delete_policy" ON contacts
  FOR DELETE TO authenticated
  USING (get_auth_role() = 'admin');

-- Companies visible to anyone who has access to view contacts
CREATE POLICY "companies_select_policy" ON companies
  FOR SELECT TO authenticated
  USING (get_auth_role() IN ('admin', 'manager', 'team_lead', 'caller'));

CREATE POLICY "companies_modify_policy" ON companies
  FOR ALL TO authenticated
  USING (get_auth_role() IN ('admin', 'manager', 'team_lead', 'caller'))
  WITH CHECK (get_auth_role() IN ('admin', 'manager', 'team_lead', 'caller'));

-- Platform Status inherits contact ownership rules
CREATE POLICY "platform_status_select" ON platform_status
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM contacts c
      WHERE c.id = platform_status.contact_id
    )
  );

CREATE POLICY "platform_status_modify" ON platform_status
  FOR ALL TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM contacts c
      WHERE c.id = platform_status.contact_id
    )
  );

-- =========================================================
-- RLS Policies: CALL LOGS & FOLLOW UPS
-- =========================================================

CREATE POLICY "dispositions_read_all" ON dispositions
  FOR SELECT TO authenticated
  USING (true);

CREATE POLICY "dispositions_admin_manage" ON dispositions
  FOR ALL TO authenticated
  USING (get_auth_role() = 'admin')
  WITH CHECK (get_auth_role() = 'admin');

CREATE POLICY "call_logs_select" ON call_logs
  FOR SELECT TO authenticated
  USING (
    get_auth_role() IN ('admin', 'manager')
    OR (
      get_auth_role() = 'team_lead'
      AND caller_id IN (SELECT id FROM users WHERE team_id = get_auth_team_id())
    )
    OR (
      get_auth_role() = 'caller'
      AND caller_id = auth.uid()
    )
  );

CREATE POLICY "call_logs_insert" ON call_logs
  FOR INSERT TO authenticated
  WITH CHECK (
    get_auth_role() IN ('admin', 'manager')
    OR caller_id = auth.uid()
  );

CREATE POLICY "follow_ups_policy" ON follow_ups
  FOR ALL TO authenticated
  USING (
    get_auth_role() IN ('admin', 'manager')
    OR (
      get_auth_role() = 'team_lead'
      AND assigned_to IN (SELECT id FROM users WHERE team_id = get_auth_team_id())
    )
    OR (
      get_auth_role() = 'caller'
      AND assigned_to = auth.uid()
    )
  );

-- =========================================================
-- RLS Policies: MESSAGES, TEMPLATES & CAMPAIGNS
-- =========================================================

CREATE POLICY "templates_read_all" ON templates
  FOR SELECT TO authenticated
  USING (active = true OR get_auth_role() IN ('admin', 'manager'));

CREATE POLICY "templates_admin_write" ON templates
  FOR ALL TO authenticated
  USING (get_auth_role() IN ('admin', 'manager'))
  WITH CHECK (get_auth_role() IN ('admin', 'manager'));

CREATE POLICY "messages_select" ON messages
  FOR SELECT TO authenticated
  USING (
    get_auth_role() IN ('admin', 'manager')
    OR EXISTS (
      SELECT 1 FROM contacts c
      WHERE c.id = messages.contact_id
    )
  );

CREATE POLICY "messages_insert" ON messages
  FOR INSERT TO authenticated
  WITH CHECK (
    get_auth_role() IN ('admin', 'manager')
    OR (
      get_auth_role() = 'caller'
      AND EXISTS (
        SELECT 1 FROM contacts c
        WHERE c.id = messages.contact_id AND c.owner_id = auth.uid()
      )
    )
  );

CREATE POLICY "campaigns_policy" ON campaigns
  FOR ALL TO authenticated
  USING (get_auth_role() IN ('admin', 'manager'))
  WITH CHECK (get_auth_role() IN ('admin', 'manager'));

CREATE POLICY "segments_policy" ON segments
  FOR ALL TO authenticated
  USING (get_auth_role() IN ('admin', 'manager', 'team_lead'))
  WITH CHECK (get_auth_role() IN ('admin', 'manager'));

-- =========================================================
-- RLS Policies: SYSTEM, AUDIT, SUPPRESSION, SETTINGS
-- =========================================================

CREATE POLICY "suppression_list_read" ON suppression_list
  FOR SELECT TO authenticated
  USING (true);

CREATE POLICY "suppression_list_admin_write" ON suppression_list
  FOR ALL TO authenticated
  USING (get_auth_role() IN ('admin', 'manager'))
  WITH CHECK (get_auth_role() IN ('admin', 'manager'));

-- Append-only audit log: everyone can write via trigger/service, Admins can read
CREATE POLICY "activity_log_read" ON activity_log
  FOR SELECT TO authenticated
  USING (get_auth_role() IN ('admin', 'manager'));

CREATE POLICY "activity_log_insert" ON activity_log
  FOR INSERT TO authenticated
  WITH CHECK (true);

-- System settings & integrations: Admins only
CREATE POLICY "integration_credentials_admin" ON integration_credentials
  FOR ALL TO authenticated
  USING (get_auth_role() = 'admin')
  WITH CHECK (get_auth_role() = 'admin');

CREATE POLICY "system_settings_read" ON system_settings
  FOR SELECT TO authenticated
  USING (true);

CREATE POLICY "system_settings_admin_write" ON system_settings
  FOR ALL TO authenticated
  USING (get_auth_role() = 'admin')
  WITH CHECK (get_auth_role() = 'admin');

CREATE POLICY "jobs_policy" ON jobs
  FOR ALL TO authenticated
  USING (get_auth_role() IN ('admin', 'manager'))
  WITH CHECK (get_auth_role() IN ('admin', 'manager'));
