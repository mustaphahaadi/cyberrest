import fs from "node:fs"
import path from "node:path"
import { DatabaseSync } from "node:sqlite"
import { sha256 } from "./crypto.js"

const VERSION = 2
const DEFAULT_POLICIES = { "require-mfa": 0, "idle-timeout": 0, "key-rotation": 1, "ip-allowlist": 0 }

// Workspace ids are never reused: a late Stripe event for a deleted customer must not reach a new one.
const SCHEMA = `
CREATE TABLE IF NOT EXISTS workspaces (
  id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'active', created INTEGER NOT NULL,
  plan TEXT NOT NULL DEFAULT 'free', cycle TEXT NOT NULL DEFAULT 'monthly', billing_status TEXT NOT NULL DEFAULT 'active',
  customer TEXT, subscription TEXT, started INTEGER, renews INTEGER, cancelling INTEGER NOT NULL DEFAULT 0,
  stripe_ts INTEGER NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
INSERT OR IGNORE INTO settings VALUES ('open-signup', '1');
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY, name TEXT NOT NULL, email TEXT NOT NULL UNIQUE COLLATE NOCASE,
  password TEXT NOT NULL, role TEXT NOT NULL CHECK (role IN ('admin','analyst','viewer')),
  status TEXT NOT NULL DEFAULT 'active', company TEXT NOT NULL DEFAULT '', phone TEXT NOT NULL DEFAULT '',
  mfa_secret TEXT, mfa_enabled INTEGER NOT NULL DEFAULT 0, mfa_last_step INTEGER NOT NULL DEFAULT 0,
  recovery TEXT NOT NULL DEFAULT '[]', is_demo INTEGER NOT NULL DEFAULT 0,
  created INTEGER NOT NULL, last_seen INTEGER,
  workspace_id INTEGER REFERENCES workspaces ON DELETE CASCADE,
  email_verified INTEGER NOT NULL DEFAULT 0, operator INTEGER NOT NULL DEFAULT 0);
CREATE INDEX IF NOT EXISTS users_workspace ON users (workspace_id);
CREATE TABLE IF NOT EXISTS sessions (
  id INTEGER PRIMARY KEY, token TEXT NOT NULL UNIQUE, user_id INTEGER NOT NULL REFERENCES users ON DELETE CASCADE,
  ip TEXT, agent TEXT, created INTEGER NOT NULL, last_seen INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS resets (
  token TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users ON DELETE CASCADE, expires INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS verifications (
  token TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users ON DELETE CASCADE, email TEXT NOT NULL, expires INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS invites (
  id INTEGER PRIMARY KEY, token TEXT NOT NULL UNIQUE, email TEXT NOT NULL COLLATE NOCASE, role TEXT NOT NULL,
  created INTEGER NOT NULL, expires INTEGER NOT NULL, workspace_id INTEGER REFERENCES workspaces ON DELETE CASCADE);
CREATE TABLE IF NOT EXISTS policies (
  workspace_id INTEGER NOT NULL REFERENCES workspaces ON DELETE CASCADE, id TEXT NOT NULL,
  enabled INTEGER NOT NULL, value TEXT NOT NULL DEFAULT '', PRIMARY KEY (workspace_id, id));
CREATE TABLE IF NOT EXISTS audit (
  id INTEGER PRIMARY KEY, ts INTEGER NOT NULL, actor TEXT NOT NULL, action TEXT NOT NULL,
  target TEXT NOT NULL, result TEXT NOT NULL, hash TEXT NOT NULL, workspace_id INTEGER NOT NULL DEFAULT 1);
CREATE INDEX IF NOT EXISTS audit_workspace ON audit (workspace_id, id);
CREATE TRIGGER IF NOT EXISTS audit_no_update BEFORE UPDATE ON audit BEGIN SELECT RAISE(ABORT, 'audit log is append-only'); END;
CREATE TRIGGER IF NOT EXISTS audit_no_delete BEFORE DELETE ON audit
  WHEN EXISTS (SELECT 1 FROM workspaces WHERE id = OLD.workspace_id) BEGIN SELECT RAISE(ABORT, 'audit log is append-only'); END;
CREATE TABLE IF NOT EXISTS events (
  id INTEGER PRIMARY KEY, ts INTEGER NOT NULL, user_id INTEGER NOT NULL REFERENCES users ON DELETE CASCADE,
  tool TEXT NOT NULL, severity TEXT NOT NULL, summary TEXT NOT NULL, score INTEGER);
CREATE INDEX IF NOT EXISTS events_ts ON events (ts);
CREATE INDEX IF NOT EXISTS events_user ON events (user_id, ts);
CREATE TABLE IF NOT EXISTS prefs (
  user_id INTEGER NOT NULL REFERENCES users ON DELETE CASCADE, key TEXT NOT NULL, value TEXT NOT NULL,
  PRIMARY KEY (user_id, key));
CREATE TABLE IF NOT EXISTS api_keys (
  id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users ON DELETE CASCADE, label TEXT NOT NULL,
  token TEXT NOT NULL UNIQUE, prefix TEXT NOT NULL, created INTEGER NOT NULL, last_used INTEGER);
CREATE TABLE IF NOT EXISTS tickets (
  id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users ON DELETE CASCADE, subject TEXT NOT NULL,
  category TEXT NOT NULL, priority TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'open', created INTEGER NOT NULL,
  audience TEXT NOT NULL DEFAULT 'workspace');
CREATE TABLE IF NOT EXISTS ticket_messages (
  id INTEGER PRIMARY KEY, ticket_id INTEGER NOT NULL REFERENCES tickets ON DELETE CASCADE,
  author TEXT NOT NULL, body TEXT NOT NULL, ts INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS inbox (
  id INTEGER PRIMARY KEY, kind TEXT NOT NULL, name TEXT NOT NULL, email TEXT NOT NULL, body TEXT NOT NULL, ts INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS webhooks (
  id INTEGER PRIMARY KEY, name TEXT NOT NULL, kind TEXT NOT NULL, url TEXT NOT NULL, secret TEXT NOT NULL,
  enabled INTEGER NOT NULL DEFAULT 1, last_status TEXT NOT NULL DEFAULT '', last_ts INTEGER, created INTEGER NOT NULL,
  workspace_id INTEGER REFERENCES workspaces ON DELETE CASCADE);
`

const auditHash = (prev, e) => sha256(JSON.stringify([prev, e.ts, e.actor, e.action, e.target, e.result]))

/** Version 1 had one workspace for the whole server. Everything in it moves into workspace 1. */
function upgradeFrom1(raw, now) {
  raw.exec(`
    CREATE TABLE workspaces (
      id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'active', created INTEGER NOT NULL,
      plan TEXT NOT NULL DEFAULT 'free', cycle TEXT NOT NULL DEFAULT 'monthly', billing_status TEXT NOT NULL DEFAULT 'active',
      customer TEXT, subscription TEXT, started INTEGER, renews INTEGER, cancelling INTEGER NOT NULL DEFAULT 0,
      stripe_ts INTEGER NOT NULL DEFAULT 0);
    CREATE TABLE settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
    INSERT INTO settings SELECT 'open-signup', CAST(enabled AS TEXT) FROM policies WHERE id = 'open-signup';
    ALTER TABLE users ADD COLUMN workspace_id INTEGER REFERENCES workspaces ON DELETE CASCADE;
    ALTER TABLE users ADD COLUMN email_verified INTEGER NOT NULL DEFAULT 0;
    ALTER TABLE users ADD COLUMN operator INTEGER NOT NULL DEFAULT 0;
    ALTER TABLE invites ADD COLUMN workspace_id INTEGER REFERENCES workspaces ON DELETE CASCADE;
    ALTER TABLE webhooks ADD COLUMN workspace_id INTEGER REFERENCES workspaces ON DELETE CASCADE;
    ALTER TABLE tickets ADD COLUMN audience TEXT NOT NULL DEFAULT 'workspace';
    ALTER TABLE audit ADD COLUMN workspace_id INTEGER NOT NULL DEFAULT 1;
    DROP TRIGGER audit_no_delete;
    ALTER TABLE policies RENAME TO policies_v1;`)
  const real = raw.prepare("SELECT * FROM users WHERE is_demo = 0 ORDER BY (role = 'admin' AND status = 'active') DESC, id").all()
  const demo = raw.prepare("SELECT * FROM users WHERE is_demo = 1").get()
  const owner = real[0]
  raw.prepare(`INSERT INTO workspaces (id, name, created, plan, cycle, billing_status, customer, subscription, started, renews, cancelling)
    SELECT 1, ?, ?, plan, cycle, status, customer, subscription, started, renews, cancelling FROM billing WHERE id = 1`)
    .run(owner ? owner.company || `${owner.name}'s workspace` : "Demo workspace", (owner || demo)?.created ?? now)
  raw.exec(`
    UPDATE users SET workspace_id = 1;
    UPDATE invites SET workspace_id = 1;
    UPDATE webhooks SET workspace_id = 1;`)
  if (owner) {
    // A workspace must have an admin, and the server must have an operator.
    raw.prepare("UPDATE users SET role = 'admin', operator = 1 WHERE id = ?").run(owner.id)
    if (demo) {
      const { lastInsertRowid } = raw.prepare("INSERT INTO workspaces (name, created) VALUES ('Demo workspace', ?)").run(demo.created)
      raw.prepare("UPDATE users SET workspace_id = ? WHERE id = ?").run(lastInsertRowid, demo.id)
    }
  }
  if (demo) raw.prepare("UPDATE users SET operator = 1, email_verified = 1 WHERE id = ?").run(demo.id)
  raw.exec(SCHEMA)
  const add = raw.prepare("INSERT OR IGNORE INTO policies (workspace_id, id, enabled, value) VALUES (?,?,?,?)")
  for (const p of raw.prepare("SELECT * FROM policies_v1 WHERE id != 'open-signup'").all()) add.run(1, p.id, p.enabled, p.value)
  for (const { id } of raw.prepare("SELECT id FROM workspaces").all())
    for (const [policy, enabled] of Object.entries(DEFAULT_POLICIES)) add.run(id, policy, enabled, "")
  raw.exec("DROP TABLE policies_v1; DROP TABLE billing;")
}

export function openDb(file, now) {
  if (file !== ":memory:") fs.mkdirSync(path.dirname(file), { recursive: true })
  const raw = new DatabaseSync(file)
  if (file !== ":memory:") fs.chmodSync(file, 0o600)
  raw.exec("PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000;")
  const transaction = (fn) => {
    raw.exec("BEGIN IMMEDIATE")
    try {
      const result = fn()
      raw.exec("COMMIT")
      return result
    } catch (err) {
      raw.exec("ROLLBACK")
      throw err
    }
  }
  const { user_version: version } = raw.prepare("PRAGMA user_version").get()
  if (version > VERSION) throw new Error("This database was written by a newer version of CyberRest")
  if (version < VERSION) {
    const old = raw.prepare("SELECT 1 FROM sqlite_master WHERE name = 'users'").get()
    if (old && file !== ":memory:") backupTo(raw, `${file}.before-v${VERSION}`)
    transaction(() => {
      if (old) upgradeFrom1(raw, now())
      else raw.exec(SCHEMA)
      raw.exec(`PRAGMA user_version = ${VERSION}`)
    })
  }

  const cache = new Map()
  const stmt = (sql) => {
    if (!cache.has(sql)) cache.set(sql, raw.prepare(sql))
    return cache.get(sql)
  }
  const db = {
    raw,
    transaction,
    get: (sql, ...args) => stmt(sql).get(...args),
    all: (sql, ...args) => stmt(sql).all(...args),
    run: (sql, ...args) => stmt(sql).run(...args),
    setting: (key) => db.get("SELECT value FROM settings WHERE key = ?", key)?.value,
    policy: (workspace, id) => db.get("SELECT * FROM policies WHERE workspace_id = ? AND id = ?", workspace, id),
    createWorkspace(name) {
      const id = Number(db.run("INSERT INTO workspaces (name, created) VALUES (?,?)", name, now()).lastInsertRowid)
      for (const [policy, enabled] of Object.entries(DEFAULT_POLICIES)) db.run("INSERT INTO policies (workspace_id, id, enabled) VALUES (?,?,?)", id, policy, enabled)
      return id
    },
    deleteWorkspace: (id) => transaction(() => {
      db.run("DELETE FROM workspaces WHERE id = ?", id) // members and their data go with it
      db.run("DELETE FROM audit WHERE workspace_id = ?", id)
    }),
    // Each entry hashes the one before it in the same workspace, so editing the file by hand breaks the chain.
    audit(workspace, actor, action, target, result = "success") {
      const entry = { ts: now(), actor, action, target: String(target), result }
      const prev = db.get("SELECT hash FROM audit WHERE workspace_id = ? ORDER BY id DESC LIMIT 1", workspace)?.hash || ""
      db.run("INSERT INTO audit (workspace_id, ts, actor, action, target, result, hash) VALUES (?,?,?,?,?,?,?)",
        workspace, entry.ts, actor, action, entry.target, result, auditHash(prev, entry))
    },
    auditIntact(workspace) {
      let prev = ""
      for (const entry of db.all("SELECT * FROM audit WHERE workspace_id = ? ORDER BY id", workspace)) {
        if (auditHash(prev, entry) !== entry.hash) return false
        prev = entry.hash
      }
      return true
    },
  }
  return db
}

/** Writes a consistent copy of a live database. */
export function backupTo(raw, target) {
  const partial = `${target}.partial`
  fs.rmSync(partial, { force: true })
  raw.prepare("VACUUM INTO ?").run(partial)
  fs.chmodSync(partial, 0o600)
  fs.renameSync(partial, target)
}
