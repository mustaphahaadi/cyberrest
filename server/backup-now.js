import fs from "node:fs"
import path from "node:path"
import { DatabaseSync } from "node:sqlite"
import { fileURLToPath } from "node:url"
import { runBackup } from "./backup.js"

const dataDir = process.env.DATA_DIR || path.join(path.dirname(fileURLToPath(import.meta.url)), "data")
const source = path.join(dataDir, "cyberrest.db")
if (!fs.existsSync(source)) {
  console.error(`There is no database at ${source}`)
  process.exit(1)
}
const raw = new DatabaseSync(source)
console.log(`Backup written: ${runBackup(raw, { dir: process.env.BACKUP_DIR || path.join(dataDir, "backups"), keep: Math.max(1, Number(process.env.BACKUP_KEEP) || 14) })}`)
raw.close()
