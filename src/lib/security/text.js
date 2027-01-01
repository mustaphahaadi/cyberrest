// Each format version fixes its key-stretching rounds, so older text still opens.
const ITERATIONS = { CR1: 100000, CR2: 600000 }
const SALT_BYTES = 16
const IV_BYTES = 12
const CURRENT = "CR2"

function bytesToBase64(bytes) {
  let binary = ""
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i])
  }
  return btoa(binary)
}

function base64ToBytes(base64) {
  let binary
  try {
    binary = atob(base64)
  } catch {
    throw new Error("The encrypted text is damaged or incomplete.")
  }
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i)
  }
  return bytes
}

async function deriveKey(password, salt, keyLength, iterations) {
  const encoder = new TextEncoder()
  const keyMaterial = await globalThis.crypto.subtle.importKey(
    "raw",
    encoder.encode(password),
    "PBKDF2",
    false,
    ["deriveKey"]
  )
  return globalThis.crypto.subtle.deriveKey(
    {
      name: "PBKDF2",
      salt,
      iterations,
      hash: "SHA-256",
    },
    keyMaterial,
    { name: "AES-GCM", length: keyLength },
    false,
    ["encrypt", "decrypt"]
  )
}

export async function encryptText(plaintext, password, algorithm) {
  if (!globalThis.crypto?.subtle) {
    throw new Error("Web Crypto API is unavailable. Please use HTTPS or localhost.")
  }
  if (!plaintext || !password) {
    throw new Error("Text and password are required.")
  }

  const keyLength = algorithm === "aes-128-gcm" ? 128 : 256
  const salt = globalThis.crypto.getRandomValues(new Uint8Array(SALT_BYTES))
  const iv = globalThis.crypto.getRandomValues(new Uint8Array(IV_BYTES))
  const key = await deriveKey(password, salt, keyLength, ITERATIONS[CURRENT])
  const encoder = new TextEncoder()
  const ciphertext = await globalThis.crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    key,
    encoder.encode(plaintext)
  )

  return [
    CURRENT,
    algorithm,
    bytesToBase64(salt),
    bytesToBase64(iv),
    bytesToBase64(new Uint8Array(ciphertext)),
  ].join(":")
}

export async function decryptText(envelope, password) {
  if (!globalThis.crypto?.subtle) {
    throw new Error("Web Crypto API is unavailable. Please use HTTPS or localhost.")
  }
  if (!envelope || !password) {
    throw new Error("Encrypted text and password are required.")
  }

  const parts = envelope.trim().split(":")
  if (parts.length !== 5 || !Object.hasOwn(ITERATIONS, parts[0])) {
    throw new Error("This is not text encrypted by CyberRest. It should start with CR1 or CR2.")
  }

  const [, alg, saltB64, ivB64, cipherB64] = parts
  if (alg !== "aes-256-gcm" && alg !== "aes-128-gcm") {
    throw new Error(`Unsupported algorithm "${alg}" in payload.`)
  }

  const keyLength = alg === "aes-128-gcm" ? 128 : 256
  const salt = base64ToBytes(saltB64)
  const iv = base64ToBytes(ivB64)
  const ciphertext = base64ToBytes(cipherB64)
  const key = await deriveKey(password, salt, keyLength, ITERATIONS[parts[0]])

  try {
    const plaintextBuffer = await globalThis.crypto.subtle.decrypt(
      { name: "AES-GCM", iv },
      key,
      ciphertext
    )
    return new TextDecoder().decode(plaintextBuffer)
  } catch {
    throw new Error("Decryption failed. Check that your password is correct and the payload was not modified.")
  }
}
