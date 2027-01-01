import crypto from "node:crypto"
import fs from "node:fs"
import path from "node:path"
import { promisify } from "node:util"

const scrypt = promisify(crypto.scrypt)
const SCRYPT = { N: 2 ** 15, r: 8, p: 1, maxmem: 64 * 1024 * 1024 }

export const sha256 = (value) => crypto.createHash("sha256").update(value).digest("hex")
export const randomToken = (bytes = 32) => crypto.randomBytes(bytes).toString("base64url")

export async function hashPassword(password) {
  const salt = crypto.randomBytes(16)
  const key = await scrypt(password.normalize("NFKC"), salt, 32, SCRYPT)
  return `${salt.toString("base64")}:${key.toString("base64")}`
}

export async function verifyPassword(password, stored) {
  const [salt, key] = stored.split(":").map((part) => Buffer.from(part, "base64"))
  const actual = await scrypt(password.normalize("NFKC"), salt, 32, SCRYPT)
  return crypto.timingSafeEqual(actual, key)
}

const B32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567"

export function base32Encode(buffer) {
  let bits = ""
  for (const byte of buffer) bits += byte.toString(2).padStart(8, "0")
  return (bits.match(/.{1,5}/g) || []).map((chunk) => B32[parseInt(chunk.padEnd(5, "0"), 2)]).join("")
}

export function base32Decode(text) {
  let bits = ""
  for (const char of text.replace(/=+$/, "").toUpperCase()) bits += B32.indexOf(char).toString(2).padStart(5, "0")
  return Buffer.from((bits.match(/.{8}/g) || []).map((byte) => parseInt(byte, 2)))
}

export function totp(secret, step) {
  const counter = Buffer.alloc(8)
  counter.writeBigUInt64BE(BigInt(step))
  const mac = crypto.createHmac("sha1", base32Decode(secret)).update(counter).digest()
  const offset = mac[19] & 15
  return String((mac.readUInt32BE(offset) & 0x7fffffff) % 1e6).padStart(6, "0")
}

/** Returns the matching time step, or null. Steps at or before `lastStep` are refused so a code works once. */
export function verifyTotp(secret, code, now, lastStep = 0) {
  const current = Math.floor(now / 30000)
  for (const step of [current, current - 1, current + 1]) {
    if (step > lastStep && totp(secret, step) === code) return step
  }
  return null
}

/** AES-256-GCM for secrets that must be readable later (TOTP seeds, webhook signing keys). */
export function createSealer({ secret, keyFile }) {
  let material = secret
  if (!material && keyFile) {
    if (!fs.existsSync(keyFile)) {
      fs.mkdirSync(path.dirname(keyFile), { recursive: true })
      fs.writeFileSync(keyFile, randomToken(), { mode: 0o600 })
    }
    material = fs.readFileSync(keyFile, "utf8")
  }
  const key = crypto.createHash("sha256").update(material || randomToken()).digest()
  return {
    seal(text) {
      const iv = crypto.randomBytes(12)
      const cipher = crypto.createCipheriv("aes-256-gcm", key, iv)
      const data = Buffer.concat([cipher.update(text, "utf8"), cipher.final()])
      return Buffer.concat([iv, cipher.getAuthTag(), data]).toString("base64")
    },
    open(sealed) {
      const raw = Buffer.from(sealed, "base64")
      const decipher = crypto.createDecipheriv("aes-256-gcm", key, raw.subarray(0, 12))
      decipher.setAuthTag(raw.subarray(12, 28))
      return Buffer.concat([decipher.update(raw.subarray(28)), decipher.final()]).toString("utf8")
    },
  }
}
