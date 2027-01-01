// OMNIX — schéma Postgres des comptes propres (Neon). Idempotent : chaque instruction est
// exécutée à chaque démarrage à froid. Une instruction par entrée : compatible pg et PGlite.

export const ACCOUNT_SCHEMA = [
  `CREATE TABLE IF NOT EXISTS omnix_accounts (
     id TEXT PRIMARY KEY,
     email TEXT NOT NULL UNIQUE,
     password_hash TEXT NOT NULL,
     username TEXT UNIQUE,
     first_name TEXT, last_name TEXT, bio TEXT, city TEXT, country TEXT, phone TEXT,
     avatar_media_id TEXT, cover_media_id TEXT,
     created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
     updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
   )`,
  `CREATE TABLE IF NOT EXISTS omnix_sessions (
     id TEXT PRIMARY KEY,
     account_id TEXT NOT NULL REFERENCES omnix_accounts(id) ON DELETE CASCADE,
     refresh_hash TEXT NOT NULL UNIQUE,
     created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
     expires_at TIMESTAMPTZ NOT NULL,
     revoked_at TIMESTAMPTZ
   )`,
  `CREATE INDEX IF NOT EXISTS omnix_sessions_account_idx ON omnix_sessions(account_id)`,
  `CREATE TABLE IF NOT EXISTS omnix_media (
     id TEXT PRIMARY KEY,
     owner_id TEXT NOT NULL REFERENCES omnix_accounts(id) ON DELETE CASCADE,
     mime TEXT NOT NULL,
     data BYTEA NOT NULL,
     created_at TIMESTAMPTZ NOT NULL DEFAULT now()
   )`,
  `CREATE TABLE IF NOT EXISTS omnix_login_failures (
     key TEXT NOT NULL,
     failed_at TIMESTAMPTZ NOT NULL DEFAULT now()
   )`,
  `CREATE INDEX IF NOT EXISTS omnix_login_failures_key_idx ON omnix_login_failures (key, failed_at)`,
];

export const SOCIAL_SCHEMA = [
  `CREATE TABLE IF NOT EXISTS omnix_posts (
     id TEXT PRIMARY KEY,
     author_id TEXT NOT NULL REFERENCES omnix_accounts(id) ON DELETE CASCADE,
     content TEXT,
     image_media_id TEXT REFERENCES omnix_media(id) ON DELETE SET NULL,
     visibility TEXT NOT NULL DEFAULT 'public',
     comments_enabled BOOLEAN NOT NULL DEFAULT true,
     shares_enabled BOOLEAN NOT NULL DEFAULT true,
     created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
     deleted_at TIMESTAMPTZ
   )`,
  `CREATE INDEX IF NOT EXISTS omnix_posts_recent_idx ON omnix_posts (created_at DESC, id DESC)`,
  `CREATE INDEX IF NOT EXISTS omnix_posts_author_idx ON omnix_posts (author_id, created_at DESC)`,
  `CREATE TABLE IF NOT EXISTS omnix_post_likes (
     post_id TEXT NOT NULL REFERENCES omnix_posts(id) ON DELETE CASCADE,
     account_id TEXT NOT NULL REFERENCES omnix_accounts(id) ON DELETE CASCADE,
     created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
     PRIMARY KEY (post_id, account_id)
   )`,
  `CREATE TABLE IF NOT EXISTS omnix_post_saves (
     post_id TEXT NOT NULL REFERENCES omnix_posts(id) ON DELETE CASCADE,
     account_id TEXT NOT NULL REFERENCES omnix_accounts(id) ON DELETE CASCADE,
     created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
     PRIMARY KEY (post_id, account_id)
   )`,
  `CREATE TABLE IF NOT EXISTS omnix_comments (
     id TEXT PRIMARY KEY,
     target_kind TEXT NOT NULL,
     target_id TEXT NOT NULL,
     author_id TEXT NOT NULL REFERENCES omnix_accounts(id) ON DELETE CASCADE,
     content TEXT NOT NULL,
     created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
     deleted_at TIMESTAMPTZ
   )`,
  `CREATE INDEX IF NOT EXISTS omnix_comments_target_idx ON omnix_comments (target_kind, target_id, created_at)`,
  `CREATE TABLE IF NOT EXISTS omnix_comment_likes (
     comment_id TEXT NOT NULL REFERENCES omnix_comments(id) ON DELETE CASCADE,
     account_id TEXT NOT NULL REFERENCES omnix_accounts(id) ON DELETE CASCADE,
     created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
     PRIMARY KEY (comment_id, account_id)
   )`,
  `CREATE TABLE IF NOT EXISTS omnix_follows (
     follower_id TEXT NOT NULL REFERENCES omnix_accounts(id) ON DELETE CASCADE,
     followee_id TEXT NOT NULL REFERENCES omnix_accounts(id) ON DELETE CASCADE,
     created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
     PRIMARY KEY (follower_id, followee_id),
     CHECK (follower_id <> followee_id)
   )`,
  `CREATE INDEX IF NOT EXISTS omnix_follows_followee_idx ON omnix_follows (followee_id)`,
  `CREATE TABLE IF NOT EXISTS omnix_blocks (
     blocker_id TEXT NOT NULL REFERENCES omnix_accounts(id) ON DELETE CASCADE,
     blocked_id TEXT NOT NULL REFERENCES omnix_accounts(id) ON DELETE CASCADE,
     created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
     PRIMARY KEY (blocker_id, blocked_id)
   )`,
  `CREATE TABLE IF NOT EXISTS omnix_reports (
     id TEXT PRIMARY KEY,
     reporter_id TEXT NOT NULL REFERENCES omnix_accounts(id) ON DELETE CASCADE,
     kind TEXT NOT NULL,
     target_id TEXT NOT NULL,
     reason TEXT NOT NULL,
     created_at TIMESTAMPTZ NOT NULL DEFAULT now()
   )`,
];

export const ALL_SCHEMA = [...ACCOUNT_SCHEMA, ...SOCIAL_SCHEMA];
