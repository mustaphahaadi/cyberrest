import assert from "node:assert/strict"
import { test } from "node:test"
import { describeDuration, estimateStrength, generatePassword } from "../src/lib/security/passwords.js"
import { decryptText, encryptText } from "../src/lib/security/text.js"

test("predictable passwords are weak, however they are decorated", () => {
  for (const p of ["Password1!", "P@ssw0rd2024!", "Qwerty123456!", "abcABC123!", "Summer2025!!", "aaaaaaaaaaaaaaaa", "Admin@123", "xy7xy7xy7xy7xy7", "elephant", "1qaz2wsx"]) {
    const r = estimateStrength(p)
    assert.equal(r.label, "Weak", `${p}: ${r.bits}`)
    assert.ok(r.advice.length, p)
  }
})

test("random passwords and long passphrases are strong", () => {
  // About 1 in 19,000 contains something word-like by chance and is rightly marked down a little.
  const missed = []
  for (let i = 0; i < 200; i++) {
    const p = generatePassword({ length: 16, lowercase: true, uppercase: true, numbers: true, symbols: true })
    const { label } = estimateStrength(p)
    assert.notEqual(label, "Weak", p)
    if (label !== "Strong") missed.push(p)
  }
  assert.ok(missed.length <= 2, missed.join("\n"))
  assert.equal(estimateStrength("marble canoe violin tundra pickle").label, "Strong")
  assert.equal(estimateStrength("correct horse battery staple").label, "Moderate")
})

test("generator honours every choice", () => {
  for (let i = 0; i < 300; i++) {
    const p = generatePassword({ length: 8, lowercase: true, uppercase: true, numbers: true, symbols: true, excludeSimilar: true })
    assert.equal(p.length, 8)
    assert.ok(/[a-z]/.test(p) && /[A-Z]/.test(p) && /\d/.test(p) && /[^a-zA-Z\d]/.test(p), p)
    assert.ok(!/[il1Lo0O|]/.test(p), p)
  }
  assert.match(generatePassword({ length: 12, numbers: true }), /^\d{12}$/)
  assert.throws(() => generatePassword({ length: 12 }), /at least one/)
})

test("durations read naturally", () => {
  assert.equal(describeDuration(0.2), "less than a second")
  assert.equal(describeDuration(3600), "about 1 hour")
  assert.equal(describeDuration(Infinity), "millions of years or more")
})

test("text encryption round-trips, rejects tampering, and opens the older format", async () => {
  const sealed = await encryptText("héllo ✓", "pw", "aes-256-gcm")
  assert.match(sealed, /^CR2:/)
  assert.equal(await decryptText(sealed, "pw"), "héllo ✓")
  await assert.rejects(decryptText(sealed, "other"), /Decryption failed/)
  await assert.rejects(decryptText("CR9:a:b:c:d", "pw"), /not text encrypted/)
  await assert.rejects(decryptText("constructor:aes-256-gcm:b:c:d", "pw"), /not text encrypted/)
  await assert.rejects(decryptText("CR2:aes-256-gcm:%%:a:b", "pw"), /damaged/)
  // CR1 as the previous version wrote it: 100,000 rounds.
  const salt = new Uint8Array(16).fill(1), iv = new Uint8Array(12).fill(2)
  const material = await crypto.subtle.importKey("raw", new TextEncoder().encode("pw"), "PBKDF2", false, ["deriveKey"])
  const key = await crypto.subtle.deriveKey({ name: "PBKDF2", hash: "SHA-256", salt, iterations: 100000 }, material, { name: "AES-GCM", length: 128 }, false, ["encrypt"])
  const data = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, new TextEncoder().encode("old"))
  const b64 = (b) => Buffer.from(b).toString("base64")
  assert.equal(await decryptText(`CR1:aes-128-gcm:${b64(salt)}:${b64(iv)}:${b64(data)}`, "pw"), "old")
})
