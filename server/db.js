import fs from "node:fs"
import path from "node:path"
import { DatabaseSync } from "node:sqlite"
import { sha256 } from "./crypto.js"

const SCHEMA = `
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
`

const auditHash = (prev, e) => sha256(JSON.stringify([prev, e.ts, e.actor, e.action, e.target, e.result]))

export function openDb(file, now) {
  if (file !== ":memory:") fs.mkdirSync(path.dirname(file), { recursive: true })
  const raw = new DatabaseSync(file)
  raw.exec(SCHEMA)
  const cache = new Map()
  const stmt = (sql) => {
    if (!cache.has(sql)) cache.set(sql, raw.prepare(sql))
    return cache.get(sql)
  }
  const db = {
    raw,
    get: (sql, ...args) => stmt(sql).get(...args),
    all: (sql, ...args) => stmt(sql).all(...args),
    run: (sql, ...args) => stmt(sql).run(...args),
    policy: (id) => db.get("SELECT * FROM policies WHERE id = ?", id),
    // Each entry hashes the previous one, so editing the file by hand breaks the chain.
    audit(actor, action, target, result = "success") {
      const entry = { ts: now(), actor, action, target: String(target), result }
      const prev = db.get("SELECT hash FROM audit ORDER BY id DESC LIMIT 1")?.hash || ""
      db.run("INSERT INTO audit (ts, actor, action, target, result, hash) VALUES (?,?,?,?,?,?)",
        entry.ts, actor, action, entry.target, result, auditHash(prev, entry))
    },
    auditIntact() {
      let prev = ""
      for (const entry of db.all("SELECT * FROM audit ORDER BY id")) {
        if (auditHash(prev, entry) !== entry.hash) return false
        prev = entry.hash
      }
      return true
    },
  }
  return db
}
