-- The version 1 schema with a little data, for testing the upgrade.
PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY, name TEXT NOT NULL, email TEXT NOT NULL UNIQUE COLLATE NOCASE,
  password TEXT NOT NULL, role TEXT NOT NULL CHECK (role IN ('admin','analyst','viewer')),
  status TEXT NOT NULL DEFAULT 'active', company TEXT NOT NULL DEFAULT '', phone TEXT NOT NULL DEFAULT '',
  mfa_secret TEXT, mfa_enabled INTEGER NOT NULL DEFAULT 0, mfa_last_step INTEGER NOT NULL DEFAULT 0,
  recovery TEXT NOT NULL DEFAULT '[]', is_demo INTEGER NOT NULL DEFAULT 0,
  created INTEGER NOT NULL, last_seen INTEGER);
CREATE TABLE IF NOT EXISTS sessions (
  id INTEGER PRIMARY KEY, token TEXT NOT NULL UNIQUE, user_id INTEGER NOT NULL REFERENCES users ON DELETE CASCADE,
  ip TEXT, agent TEXT, created INTEGER NOT NULL, last_seen INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS resets (
  token TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users ON DELETE CASCADE, expires INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS invites (
  id INTEGER PRIMARY KEY, token TEXT NOT NULL UNIQUE, email TEXT NOT NULL COLLATE NOCASE, role TEXT NOT NULL,
  created INTEGER NOT NULL, expires INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS policies (id TEXT PRIMARY KEY, enabled INTEGER NOT NULL, value TEXT NOT NULL DEFAULT '');
CREATE TABLE IF NOT EXISTS audit (
  id INTEGER PRIMARY KEY, ts INTEGER NOT NULL, actor TEXT NOT NULL, action TEXT NOT NULL,
  target TEXT NOT NULL, result TEXT NOT NULL, hash TEXT NOT NULL);
CREATE TRIGGER IF NOT EXISTS audit_no_update BEFORE UPDATE ON audit BEGIN SELECT RAISE(ABORT, 'audit log is append-only'); END;
CREATE TRIGGER IF NOT EXISTS audit_no_delete BEFORE DELETE ON audit BEGIN SELECT RAISE(ABORT, 'audit log is append-only'); END;
CREATE TABLE IF NOT EXISTS events (
  id INTEGER PRIMARY KEY, ts INTEGER NOT NULL, user_id INTEGER NOT NULL REFERENCES users ON DELETE CASCADE,
  tool TEXT NOT NULL, severity TEXT NOT NULL, summary TEXT NOT NULL, score INTEGER);
CREATE INDEX IF NOT EXISTS events_ts ON events (ts);
CREATE TABLE IF NOT EXISTS prefs (
  user_id INTEGER NOT NULL REFERENCES users ON DELETE CASCADE, key TEXT NOT NULL, value TEXT NOT NULL,
  PRIMARY KEY (user_id, key));
CREATE TABLE IF NOT EXISTS api_keys (
  id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users ON DELETE CASCADE, label TEXT NOT NULL,
  token TEXT NOT NULL UNIQUE, prefix TEXT NOT NULL, created INTEGER NOT NULL, last_used INTEGER);
CREATE TABLE IF NOT EXISTS tickets (
  id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users ON DELETE CASCADE, subject TEXT NOT NULL,
  category TEXT NOT NULL, priority TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'open', created INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS ticket_messages (
  id INTEGER PRIMARY KEY, ticket_id INTEGER NOT NULL REFERENCES tickets ON DELETE CASCADE,
  author TEXT NOT NULL, body TEXT NOT NULL, ts INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS inbox (
  id INTEGER PRIMARY KEY, kind TEXT NOT NULL, name TEXT NOT NULL, email TEXT NOT NULL, body TEXT NOT NULL, ts INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS webhooks (
  id INTEGER PRIMARY KEY, name TEXT NOT NULL, kind TEXT NOT NULL, url TEXT NOT NULL, secret TEXT NOT NULL,
  enabled INTEGER NOT NULL DEFAULT 1, last_status TEXT NOT NULL DEFAULT '', last_ts INTEGER, created INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS billing (
  id INTEGER PRIMARY KEY CHECK (id = 1), plan TEXT NOT NULL DEFAULT 'free', cycle TEXT NOT NULL DEFAULT 'monthly',
  status TEXT NOT NULL DEFAULT 'active', customer TEXT, subscription TEXT, started INTEGER, renews INTEGER,
  cancelling INTEGER NOT NULL DEFAULT 0);
INSERT OR IGNORE INTO billing (id) VALUES (1);
INSERT OR IGNORE INTO policies (id, enabled) VALUES
  ('require-mfa', 0), ('idle-timeout', 0), ('key-rotation', 1), ('open-signup', 1), ('ip-allowlist', 0);
INSERT INTO users (id, name, email, password, role, company, is_demo, created) VALUES
  (1, 'Demo User', 'demo@example.com', 'x', 'admin', '', 1, 100), (2, 'Ada', 'ada@x.io', 'x', 'admin', 'Ada Ltd', 0, 200), (3, 'Vic', 'vic@x.io', 'x', 'viewer', '', 0, 300);
INSERT INTO events (ts, user_id, tool, severity, summary) VALUES (400, 3, 't', 'low', 's');
INSERT INTO webhooks (name, kind, url, secret, created) VALUES ('h', 'generic', 'https://e.com', 's', 1);
UPDATE billing SET plan = 'premium';
UPDATE policies SET enabled = 1 WHERE id = 'require-mfa';
UPDATE policies SET enabled = 0 WHERE id = 'open-signup';
INSERT INTO audit VALUES (1, 1000, 'ada@x.io', 'user.registered', 'ada@x.io as admin', 'success', '7f012991d75eeef83227ce48eb5641976e61317ea6c55ef0e316d4816054d001');
INSERT INTO audit VALUES (2, 1000, 'ada@x.io', 'auth.login', '127.0.0.1', 'success', '506b69c3a903e518e003be75e2b2058fb5044a179a8309a2e76abe0f7518c5ef');
