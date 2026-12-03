-- 0001_init: core schema. Dialect-neutral subset (SQLite + PostgreSQL).
-- IDs are app-generated TEXT (UUID). Timestamps are TEXT ISO-8601 UTC. Booleans are INTEGER 0/1.

CREATE TABLE IF NOT EXISTS schema_migrations (
  version    TEXT PRIMARY KEY,
  applied_at TEXT NOT NULL
);

-- ---------- admin ----------
CREATE TABLE IF NOT EXISTS users (
  id             TEXT PRIMARY KEY,
  email          TEXT NOT NULL UNIQUE,           -- stored lowercased
  name           TEXT NOT NULL,
  password_hash  TEXT NOT NULL,                  -- scrypt
  role           TEXT NOT NULL DEFAULT 'editor' CHECK (role IN ('admin', 'editor')),
  disabled       INTEGER NOT NULL DEFAULT 0,
  created_at     TEXT NOT NULL,
  updated_at     TEXT NOT NULL,
  last_login_at  TEXT
);

CREATE TABLE IF NOT EXISTS sessions (
  id           TEXT PRIMARY KEY,                 -- sha256(raw session token); raw token only in cookie
  user_id      TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  csrf_token   TEXT NOT NULL,
  created_at   TEXT NOT NULL,
  expires_at   TEXT NOT NULL,
  last_seen_at TEXT,
  user_agent   TEXT,
  ip           TEXT
);
CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_sessions_expires ON sessions(expires_at);

-- ---------- leads ----------
CREATE TABLE IF NOT EXISTS leads (
  id         TEXT PRIMARY KEY,
  source     TEXT NOT NULL,                      -- brand_enquiry | creator_application | contact
  name       TEXT,
  company    TEXT,
  email      TEXT NOT NULL,
  phone      TEXT,
  message    TEXT,                               -- brief / message
  status     TEXT NOT NULL DEFAULT 'new'
               CHECK (status IN ('new', 'contacted', 'qualified', 'won', 'lost', 'spam')),
  data       TEXT NOT NULL DEFAULT '{}',         -- JSON of source-specific extra fields
  ip_hash    TEXT,                               -- sha256(salted ip); never raw PII
  user_agent TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_leads_status ON leads(status);
CREATE INDEX IF NOT EXISTS idx_leads_source ON leads(source);
CREATE INDEX IF NOT EXISTS idx_leads_created ON leads(created_at);
CREATE INDEX IF NOT EXISTS idx_leads_email ON leads(email);

-- ---------- content ----------
CREATE TABLE IF NOT EXISTS services (
  id          TEXT PRIMARY KEY,
  slug        TEXT NOT NULL UNIQUE,
  title       TEXT NOT NULL,
  description TEXT NOT NULL,
  icon        TEXT,
  position    INTEGER NOT NULL DEFAULT 0,
  published   INTEGER NOT NULL DEFAULT 1,
  created_at  TEXT NOT NULL,
  updated_at  TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS portfolio_items (
  id           TEXT PRIMARY KEY,
  slug         TEXT NOT NULL UNIQUE,
  title        TEXT NOT NULL,                    -- e.g. campaign title
  brand        TEXT,                             -- client / brand name
  category     TEXT,
  summary      TEXT,
  body         TEXT,
  image_url    TEXT,
  image_alt    TEXT,
  results      TEXT NOT NULL DEFAULT '[]',       -- JSON array of strings
  position     INTEGER NOT NULL DEFAULT 0,
  published    INTEGER NOT NULL DEFAULT 1,
  created_at   TEXT NOT NULL,
  updated_at   TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_portfolio_published ON portfolio_items(published);

CREATE TABLE IF NOT EXISTS testimonials (
  id             TEXT PRIMARY KEY,
  author_name    TEXT NOT NULL,
  author_role    TEXT,
  author_company TEXT,
  quote          TEXT NOT NULL,
  avatar_url     TEXT,
  rating         INTEGER,
  position       INTEGER NOT NULL DEFAULT 0,
  published      INTEGER NOT NULL DEFAULT 1,
  created_at     TEXT NOT NULL,
  updated_at     TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS team_members (
  id         TEXT PRIMARY KEY,
  name       TEXT NOT NULL,
  role       TEXT,
  bio        TEXT,
  photo_url  TEXT,
  email      TEXT,
  position   INTEGER NOT NULL DEFAULT 0,
  published  INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS posts (
  id             TEXT PRIMARY KEY,
  slug           TEXT NOT NULL UNIQUE,
  title          TEXT NOT NULL,
  excerpt        TEXT,
  body           TEXT,
  cover_image_url TEXT,
  author_name    TEXT,
  status         TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published')),
  published_at   TEXT,
  created_at     TEXT NOT NULL,
  updated_at     TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_posts_status ON posts(status);

CREATE TABLE IF NOT EXISTS media (
  id            TEXT PRIMARY KEY,
  filename      TEXT NOT NULL,                   -- stored (random) filename
  original_name TEXT,
  mime          TEXT NOT NULL,
  size          INTEGER NOT NULL,
  url           TEXT NOT NULL,
  storage_key   TEXT NOT NULL,
  uploaded_by   TEXT REFERENCES users(id) ON DELETE SET NULL,
  created_at    TEXT NOT NULL
);

-- ---------- newsletter ----------
CREATE TABLE IF NOT EXISTS newsletter_subscribers (
  id                    TEXT PRIMARY KEY,
  email                 TEXT NOT NULL UNIQUE,    -- lowercased
  status                TEXT NOT NULL DEFAULT 'pending'
                          CHECK (status IN ('pending', 'confirmed', 'unsubscribed')),
  confirm_token_hash    TEXT,                    -- sha256 of confirmation token
  unsubscribe_token_hash TEXT,                   -- sha256 of unsubscribe token
  source                TEXT,
  created_at            TEXT NOT NULL,
  confirmed_at          TEXT,
  unsubscribed_at       TEXT
);
CREATE INDEX IF NOT EXISTS idx_newsletter_status ON newsletter_subscribers(status);

-- ---------- analytics ----------
CREATE TABLE IF NOT EXISTS analytics_events (
  id         TEXT PRIMARY KEY,
  name       TEXT NOT NULL,                      -- form_submission | cta_click | ...
  path       TEXT,                               -- page path (no query)
  props      TEXT NOT NULL DEFAULT '{}',         -- JSON, PII stripped
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_analytics_name ON analytics_events(name);
CREATE INDEX IF NOT EXISTS idx_analytics_created ON analytics_events(created_at);
