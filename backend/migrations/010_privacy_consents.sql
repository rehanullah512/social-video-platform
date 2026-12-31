CREATE TABLE IF NOT EXISTS privacy_notice_versions (
  version TEXT PRIMARY KEY,
  notice_hash CHAR(64) NOT NULL,
  published_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS user_privacy_consents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  notice_version TEXT NOT NULL REFERENCES privacy_notice_versions(version),
  consent_type TEXT NOT NULL CHECK (consent_type IN ('privacy_notice_acknowledgement', 'terms_acceptance', 'marketing_opt_in')),
  accepted BOOLEAN NOT NULL,
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  source TEXT NOT NULL DEFAULT 'android_app' CHECK (source IN ('android_app', 'web', 'support')),
  UNIQUE (user_id, notice_version, consent_type)
);
CREATE INDEX IF NOT EXISTS user_privacy_consents_user_idx
  ON user_privacy_consents (user_id, recorded_at DESC);

INSERT INTO privacy_notice_versions (version, notice_hash, published_at)
VALUES ('draft-2026-12-31', repeat('0', 64), NOW())
ON CONFLICT (version) DO NOTHING;
