-- ============================================================
-- REPO-GUARDIAN Database Schema
-- Supabase PostgreSQL Migration
-- ============================================================

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ─── PROFILES ───────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  github_username TEXT NOT NULL,
  avatar_url TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_profiles_github_username ON profiles(github_username);

-- ─── REPOS ──────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS repos (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  owner TEXT NOT NULL,
  name TEXT NOT NULL,
  full_name TEXT GENERATED ALWAYS AS (owner || '/' || name) STORED,
  html_url TEXT NOT NULL,
  default_branch TEXT NOT NULL DEFAULT 'main',
  webhook_id BIGINT,
  updated BOOLEAN DEFAULT FALSE,
  latest_sha TEXT,
  last_scanned_sha TEXT,
  last_scan_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(owner, name)
);

CREATE INDEX idx_repos_owner ON repos(owner);
CREATE INDEX idx_repos_full_name ON repos(full_name);
CREATE INDEX idx_repos_updated ON repos(updated);

-- ─── REPO MEMBERS ───────────────────────────────────────────
CREATE TABLE IF NOT EXISTS repo_members (
  repo_id UUID NOT NULL REFERENCES repos(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role TEXT NOT NULL DEFAULT 'owner' CHECK (role IN ('owner', 'admin', 'member')),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  PRIMARY KEY (repo_id, user_id)
);

CREATE INDEX idx_repo_members_user ON repo_members(user_id);

-- ─── SCANS ──────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS scans (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  repo_id UUID NOT NULL REFERENCES repos(id) ON DELETE CASCADE,
  requested_by UUID NOT NULL REFERENCES auth.users(id),
  target_sha TEXT,
  status TEXT NOT NULL DEFAULT 'queued' CHECK (status IN ('queued', 'running', 'completed', 'failed', 'timeout')),
  report_json JSONB,
  score INT CHECK (score >= 0 AND score <= 100),
  metrics JSONB,
  error_message TEXT,
  started_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_scans_repo_id ON scans(repo_id);
CREATE INDEX idx_scans_status ON scans(status);
CREATE INDEX idx_scans_created_at ON scans(created_at DESC);
CREATE INDEX idx_scans_repo_status ON scans(repo_id, status);

-- ─── WEBHOOK EVENTS ─────────────────────────────────────────
CREATE TABLE IF NOT EXISTS webhook_events (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  repo_id UUID NOT NULL REFERENCES repos(id) ON DELETE CASCADE,
  delivery_id TEXT NOT NULL UNIQUE,
  event_type TEXT NOT NULL,
  payload JSONB NOT NULL DEFAULT '{}',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_webhook_events_repo ON webhook_events(repo_id);
CREATE INDEX idx_webhook_events_type ON webhook_events(event_type);

-- ─── ROW LEVEL SECURITY ────────────────────────────────────
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE repos ENABLE ROW LEVEL SECURITY;
ALTER TABLE repo_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE scans ENABLE ROW LEVEL SECURITY;
ALTER TABLE webhook_events ENABLE ROW LEVEL SECURITY;

-- Profiles: users can read/update own profile
CREATE POLICY "Users can view own profile"
  ON profiles FOR SELECT
  USING (auth.uid() = id);

CREATE POLICY "Users can update own profile"
  ON profiles FOR UPDATE
  USING (auth.uid() = id);

CREATE POLICY "Users can insert own profile"
  ON profiles FOR INSERT
  WITH CHECK (auth.uid() = id);

-- Repos: users see repos they are members of
CREATE POLICY "Users can view their repos"
  ON repos FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM repo_members
      WHERE repo_members.repo_id = repos.id
      AND repo_members.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can insert repos"
  ON repos FOR INSERT
  WITH CHECK (TRUE);

CREATE POLICY "Owners can update repos"
  ON repos FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM repo_members
      WHERE repo_members.repo_id = repos.id
      AND repo_members.user_id = auth.uid()
      AND repo_members.role = 'owner'
    )
  );

-- Repo members: users see memberships of repos they belong to
CREATE POLICY "Users can view repo memberships"
  ON repo_members FOR SELECT
  USING (user_id = auth.uid());

CREATE POLICY "Users can insert repo memberships"
  ON repo_members FOR INSERT
  WITH CHECK (user_id = auth.uid());

-- Scans: users see scans for repos they belong to
CREATE POLICY "Users can view scans for their repos"
  ON scans FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM repo_members
      WHERE repo_members.repo_id = scans.repo_id
      AND repo_members.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can create scans for their repos"
  ON scans FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM repo_members
      WHERE repo_members.repo_id = scans.repo_id
      AND repo_members.user_id = auth.uid()
    )
  );

-- Webhook events: viewable by repo members
CREATE POLICY "Users can view webhook events for their repos"
  ON webhook_events FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM repo_members
      WHERE repo_members.repo_id = webhook_events.repo_id
      AND repo_members.user_id = auth.uid()
    )
  );

-- ─── SERVICE ROLE POLICIES ──────────────────────────────────
-- Allow service role full access (for backend & worker)
CREATE POLICY "Service role full access profiles"
  ON profiles FOR ALL
  USING (auth.role() = 'service_role');

CREATE POLICY "Service role full access repos"
  ON repos FOR ALL
  USING (auth.role() = 'service_role');

CREATE POLICY "Service role full access repo_members"
  ON repo_members FOR ALL
  USING (auth.role() = 'service_role');

CREATE POLICY "Service role full access scans"
  ON scans FOR ALL
  USING (auth.role() = 'service_role');

CREATE POLICY "Service role full access webhook_events"
  ON webhook_events FOR ALL
  USING (auth.role() = 'service_role');

-- ─── TRIGGER: Auto-create profile on signup ─────────────────
CREATE OR REPLACE FUNCTION handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO profiles (id, github_username, avatar_url)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'user_name', NEW.raw_user_meta_data->>'preferred_username', 'unknown'),
    COALESCE(NEW.raw_user_meta_data->>'avatar_url', '')
  );
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE OR REPLACE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION handle_new_user();
