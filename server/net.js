import dns from "node:dns"
import https from "node:https"
import net from "node:net"

const privateRanges = new net.BlockList()
for (const [base, bits] of [["10.0.0.0", 8], ["172.16.0.0", 12], ["192.168.0.0", 16], ["127.0.0.0", 8]])
  privateRanges.addSubnet(base, bits, "ipv4")

const nonPublic = new net.BlockList()
for (const [base, bits] of [
  ["0.0.0.0", 8], ["10.0.0.0", 8], ["100.64.0.0", 10], ["127.0.0.0", 8], ["169.254.0.0", 16], ["172.16.0.0", 12],
  ["192.0.0.0", 24], ["192.168.0.0", 16], ["198.18.0.0", 15], ["224.0.0.0", 4], ["240.0.0.0", 4],
]) nonPublic.addSubnet(base, bits, "ipv4")

/** Only global-unicast IPv6 (2000::/3) counts as public; 6to4 and NAT64 forms can embed private IPv4. */
export function isPublicAddress(ip) {
  if (net.isIPv4(ip)) return !nonPublic.check(ip, "ipv4")
  if (!net.isIPv6(ip)) return false
  return /^[23]/i.test(ip) && !/^2002:/i.test(ip)
}

export const isPrivateIPv4 = (ip) => net.isIPv4(ip) && privateRanges.check(ip, "ipv4")

/** Resolves and vets the address inside the connection itself, so DNS cannot change between check and use. */
function publicLookup(hostname, options, callback) {
  dns.lookup(hostname, { ...options, all: true }, (err, addresses) => {
    if (err) return callback(err)
    if (!addresses.length || addresses.some((a) => !isPublicAddress(a.address)))
      return callback(new Error("That URL points to a private or reserved address"))
    if (options.all) return callback(null, addresses)
    callback(null, addresses[0].address, addresses[0].family)
  })
}

export function checkWebhookUrl(value) {
  let url
  try {
    url = new URL(value)
  } catch {
    return "Enter a valid URL"
  }
  if (url.protocol !== "https:") return "Webhook URLs must use https"
  if (url.username || url.password) return "Do not put credentials in the URL"
  const host = url.hostname.replace(/^\[|\]$/g, "")
  if (net.isIP(host) && !isPublicAddress(host)) return "That URL points to a private or reserved address"
  return null
}

export function postJson(url, body, headers = {}) {
  return new Promise((resolve, reject) => {
    const problem = checkWebhookUrl(url)
    if (problem) return reject(new Error(problem))
    const req = https.request(url, {
      method: "POST",
      lookup: publicLookup,
      timeout: 8000,
      headers: { "content-type": "application/json", "content-length": Buffer.byteLength(body), "user-agent": "CyberRest-Webhook", ...headers },
    }, (res) => {
      res.resume()
      res.on("end", () => resolve(res.statusCode))
    })
    req.on("timeout", () => req.destroy(new Error("Timed out")))
    req.on("error", reject)
    req.end(body)
  })
}

export const SCAN_PORTS = [
  [21, "FTP"], [22, "SSH"], [23, "Telnet"], [25, "SMTP"], [53, "DNS"], [80, "HTTP"], [139, "NetBIOS"], [443, "HTTPS"],
  [445, "SMB"], [1433, "MS SQL"], [3306, "MySQL"], [3389, "RDP"], [5432, "PostgreSQL"], [5900, "VNC"], [6379, "Redis"],
  [8080, "HTTP (alt)"], [9200, "Elasticsearch"], [27017, "MongoDB"],
]

export function probePort(host, port, timeout = 1000) {
  return new Promise((resolve) => {
    const socket = net.connect({ host, port })
    const done = (state) => {
      socket.destroy()
      resolve(state)
    }
    socket.setTimeout(timeout, () => done("filtered"))
    socket.on("connect", () => done("open"))
    socket.on("error", (err) => done(err.code === "ECONNREFUSED" ? "closed" : "filtered"))
  })
}
