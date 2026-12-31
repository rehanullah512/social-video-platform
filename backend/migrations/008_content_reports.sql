CREATE TABLE IF NOT EXISTS content_reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  reporter_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  post_id UUID NOT NULL REFERENCES creator_posts(id) ON DELETE CASCADE,
  category TEXT NOT NULL CHECK (category IN ('harassment', 'spam', 'impersonation', 'sexual_content', 'violence', 'child_safety', 'other')),
  details TEXT NOT NULL DEFAULT '' CHECK (char_length(details) <= 2000),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'under_review', 'actioned', 'dismissed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT content_reports_no_duplicate UNIQUE (reporter_id, post_id)
);
CREATE INDEX IF NOT EXISTS content_reports_queue_idx ON content_reports (status, created_at);

CREATE TABLE IF NOT EXISTS content_moderation_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  content_report_id UUID REFERENCES content_reports(id) ON DELETE SET NULL,
  actor_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  event_type TEXT NOT NULL,
  reason TEXT NOT NULL DEFAULT '' CHECK (char_length(reason) <= 2000),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS content_moderation_events_report_idx
  ON content_moderation_events (content_report_id, created_at DESC);
