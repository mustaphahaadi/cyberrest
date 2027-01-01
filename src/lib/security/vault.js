const ITERATIONS = 600000
const encode = (bytes) => {
  let out = ""
  for (const b of new Uint8Array(bytes)) out += String.fromCharCode(b)
  return btoa(out)
}
const decode = (text) => Uint8Array.from(atob(text), (c) => c.charCodeAt(0))

export async function deriveVaultKey(passphrase, salt, iterations = ITERATIONS) {
  const material = await crypto.subtle.importKey("raw", new TextEncoder().encode(passphrase.normalize("NFKC")), "PBKDF2", false, ["deriveKey"])
  return crypto.subtle.deriveKey({ name: "PBKDF2", hash: "SHA-256", salt: decode(salt), iterations }, material, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"])
}

export async function createVault(passphrase, data) {
  const header = { v: 1, salt: encode(crypto.getRandomValues(new Uint8Array(16))), iterations: ITERATIONS }
  const key = await deriveVaultKey(passphrase, header.salt)
  return { key, sealed: await sealVault(key, header, data) }
}

export async function sealVault(key, { v, salt, iterations }, data) {
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const cipher = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, new TextEncoder().encode(JSON.stringify(data)))
  return { v, salt, iterations, iv: encode(iv), data: encode(cipher) }
}

export async function openVault(passphrase, sealed) {
  const key = await deriveVaultKey(passphrase, sealed.salt, sealed.iterations)
  try {
    const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv: decode(sealed.iv) }, key, decode(sealed.data))
    return { key, data: JSON.parse(new TextDecoder().decode(plain)) }
  } catch {
    throw new Error("Wrong passphrase")
  }
}
