import fs from "node:fs"
import path from "node:path"
import { backupTo } from "./db.js"

const DAY = 86400000
const PATTERN = /^cyberrest-\d{4}-\d\d-\d\dT\d{6}Z\.db$/

const list = (dir) => (fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => PATTERN.test(f)).sort() : [])

/** Writes a dated copy and keeps the newest `keep`. */
export function runBackup(raw, { dir, keep = 14, now = Date.now() }) {
  fs.mkdirSync(dir, { recursive: true, mode: 0o700 })
  const stamp = new Date(now).toISOString().replace(/\.\d+Z$/, "Z").replace(/:/g, "")
  const file = path.join(dir, `cyberrest-${stamp}.db`)
  backupTo(raw, file)
  for (const old of list(dir).slice(0, -keep)) fs.rmSync(path.join(dir, old))
  return file
}

/** Backs up once a day, and soon after start if the newest copy is older than that. */
export function scheduleBackups(raw, { dir, keep, log, onError }) {
  const tick = () => {
    const newest = list(dir).at(-1)
    if (newest && Date.now() - fs.statSync(path.join(dir, newest)).mtimeMs < DAY) return
    try {
      log(`Backup written: ${runBackup(raw, { dir, keep })}`)
    } catch (err) {
      onError(err)
    }
  }
  const timers = [setTimeout(tick, 5000), setInterval(tick, 3600000)]
  timers.forEach((t) => t.unref())
  return () => timers.forEach(clearTimeout)
}
