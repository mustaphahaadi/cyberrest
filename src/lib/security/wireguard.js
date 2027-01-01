const toBase64 = (bytes) => btoa(String.fromCharCode(...bytes))
const fromBase64Url = (text) => Uint8Array.from(atob(text.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0))

export async function generateKeyPair() {
  let pair
  try {
    pair = await crypto.subtle.generateKey({ name: "X25519" }, true, ["deriveBits"])
  } catch {
    throw new Error("This browser cannot create WireGuard keys. Update it, or use a current Chrome, Firefox or Safari.")
  }
  const jwk = await crypto.subtle.exportKey("jwk", pair.privateKey)
  return { privateKey: toBase64(fromBase64Url(jwk.d)), publicKey: toBase64(fromBase64Url(jwk.x)) }
}

export const generatePresharedKey = () => toBase64(crypto.getRandomValues(new Uint8Array(32)))

export function validateTunnel({ endpoint, port, subnet, clients, dns }) {
  if (!/^[a-z0-9.-]+$/i.test(endpoint.trim())) return "Enter the server's public hostname or IPv4 address"
  if (!(Number.isInteger(Number(port)) && port >= 1 && port <= 65535)) return "Port must be from 1 to 65535"
  if (!/^(10|172|192)\.\d{1,3}\.\d{1,3}$/.test(subnet) || subnet.split(".").some((n) => Number(n) > 255)) return "Enter the first three parts of a private range, such as 10.8.0"
  if (!(clients >= 1 && clients <= 50)) return "Choose 1 to 50 devices"
  if (dns.trim() && !/^[\d.,:a-f\s]+$/i.test(dns)) return "DNS must be one or more IP addresses"
  return null
}

export async function buildTunnel({ endpoint, port, subnet, clients, dns, fullTunnel }) {
  const server = await generateKeyPair()
  const peers = await Promise.all(Array.from({ length: clients }, async (_, i) => ({ ...(await generateKeyPair()), psk: generatePresharedKey(), ip: `${subnet}.${i + 2}`, name: `device-${i + 1}` })))
  return {
    server: `[Interface]\nAddress = ${subnet}.1/24\nListenPort = ${port}\nPrivateKey = ${server.privateKey}\n${peers.map((p) => `\n[Peer]\n# ${p.name}\nPublicKey = ${p.publicKey}\nPresharedKey = ${p.psk}\nAllowedIPs = ${p.ip}/32\n`).join("")}`,
    clients: peers.map((p) => ({
      name: p.name,
      config: `[Interface]\nPrivateKey = ${p.privateKey}\nAddress = ${p.ip}/32\n${dns.trim() ? `DNS = ${dns.trim()}\n` : ""}\n[Peer]\nPublicKey = ${server.publicKey}\nPresharedKey = ${p.psk}\nEndpoint = ${endpoint.trim()}:${port}\nAllowedIPs = ${fullTunnel ? "0.0.0.0/0, ::/0" : `${subnet}.0/24`}\nPersistentKeepalive = 25\n`,
    })),
  }
}
