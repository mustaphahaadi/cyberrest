const B32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567"

function decodeBase32(secret) {
  let bits = ""
  for (const char of secret) bits += B32.indexOf(char).toString(2).padStart(5, "0")
  return Uint8Array.from(bits.match(/.{8}/g) || [], (byte) => parseInt(byte, 2))
}

/** Accepts an otpauth:// link or a bare secret key. Throws with a readable message. */
export function parseOtp(input, name = "") {
  const raw = input.trim()
  let account = { name: name.trim(), secret: raw, digits: 6, period: 30, algorithm: "SHA-1" }
  if (/^otpauth:/i.test(raw)) {
    const url = new URL(raw)
    if (!/^otpauth:\/\/totp\//i.test(raw)) throw new Error("Only time-based (TOTP) codes are supported")
    const label = decodeURIComponent(url.pathname.split("/").at(-1))
    const issuer = url.searchParams.get("issuer")
    account = {
      name: account.name || (issuer && !label.startsWith(issuer) ? `${issuer}: ${label}` : label),
      secret: url.searchParams.get("secret") || "",
      digits: Number(url.searchParams.get("digits") || 6), period: Number(url.searchParams.get("period") || 30),
      algorithm: (url.searchParams.get("algorithm") || "SHA1").toUpperCase().replace(/^SHA-?/, "SHA-"),
    }
  }
  account.secret = account.secret.replace(/[\s-]/g, "").replace(/=+$/, "").toUpperCase()
  if (!/^[A-Z2-7]{8,}$/.test(account.secret)) throw new Error("That is not a valid setup key. It should contain only letters A–Z and digits 2–7.")
  if (![6, 7, 8].includes(account.digits) || !(account.period >= 10 && account.period <= 120) || !["SHA-1", "SHA-256", "SHA-512"].includes(account.algorithm)) throw new Error("Unsupported code settings")
  if (!account.name) throw new Error("Give the account a name")
  return account
}

export async function totpCode({ secret, digits, period, algorithm }, time = Date.now()) {
  const counter = new DataView(new ArrayBuffer(8))
  counter.setBigUint64(0, BigInt(Math.floor(time / 1000 / period)))
  const key = await crypto.subtle.importKey("raw", decodeBase32(secret), { name: "HMAC", hash: algorithm }, false, ["sign"])
  const mac = new DataView(await crypto.subtle.sign("HMAC", key, counter.buffer))
  const offset = mac.getUint8(mac.byteLength - 1) & 15
  return String((mac.getUint32(offset) & 0x7fffffff) % 10 ** digits).padStart(digits, "0")
}
