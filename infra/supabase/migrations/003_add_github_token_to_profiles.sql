-- Migration 003: Add github_token column to profiles
-- This stores each user's GitHub OAuth access token so the backend
-- can use it (instead of the shared server token) when creating webhooks
-- on repos belonging to that user's GitHub account.

ALTER TABLE profiles
  ADD COLUMN IF NOT EXISTS github_token TEXT;

-- Service role can update this column
-- (covered by existing service_role policy on profiles)

COMMENT ON COLUMN profiles.github_token IS
  'GitHub OAuth access token for this user, stored on login to allow per-user webhook creation';
