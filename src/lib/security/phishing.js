const BRANDS = {
  paypal: ["paypal.com"], google: ["google.com"], microsoft: ["microsoft.com", "microsoftonline.com"], apple: ["apple.com"],
  amazon: ["amazon.com", "amazonaws.com"], facebook: ["facebook.com"], instagram: ["instagram.com"], netflix: ["netflix.com"],
  linkedin: ["linkedin.com"], dropbox: ["dropbox.com"], docusign: ["docusign.com", "docusign.net"], coinbase: ["coinbase.com"],
  binance: ["binance.com"], whatsapp: ["whatsapp.com"], outlook: ["outlook.com"], icloud: ["icloud.com"], dhl: ["dhl.com"],
  fedex: ["fedex.com"], usps: ["usps.com"], wellsfargo: ["wellsfargo.com"], chase: ["chase.com"], github: ["github.com"],
}
const SHORTENERS = new Set(["bit.ly", "tinyurl.com", "t.co", "goo.gl", "ow.ly", "is.gd", "buff.ly", "cutt.ly", "rebrand.ly", "shorturl.at", "rb.gy", "t.ly"])
const ABUSED_TLDS = new Set(["zip", "mov", "xyz", "top", "click", "link", "gq", "tk", "ml", "cf", "ga", "work", "rest", "country", "kim", "icu", "cam", "buzz"])
const TWO_PART = /\.(co|com|org|net|gov|ac|edu)\.[a-z]{2}$/

export const registrableDomain = (host) => host.split(".").slice(TWO_PART.test(host) ? -3 : -2).join(".")

function editDistance(a, b) {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i++) {
    const next = [i]
    for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] !== b[j - 1]))
    row = next
  }
  return row[b.length]
}
const unLeet = (s) => s.replace(/0/g, "o").replace(/1/g, "l").replace(/3/g, "e").replace(/5/g, "s").replace(/rn/g, "m").replace(/vv/g, "w")

function verdict(findings) {
  const score = Math.min(100, findings.reduce((sum, f) => sum + f.weight, 0))
  return { score, level: score >= 60 ? "high" : score >= 25 ? "medium" : "low", findings }
}

function urlFindings(input) {
  const raw = input.trim()
  let url
  try {
    url = new URL(/^[a-z][a-z0-9+.-]*:/i.test(raw) && !/^[^/]*:\d/.test(raw) ? raw : `http://${raw}`)
  } catch {
    return null
  }
  if (!/^https?:$/.test(url.protocol)) return { host: url.protocol, findings: [{ weight: 60, title: "Not a web address", detail: `Links starting with ${url.protocol} can run code or open other apps.` }] }
  const host = url.hostname.toLowerCase().replace(/\.$/, "")
  if (!host.includes(".") && !host.startsWith("[") && host !== "localhost") return null
  const domain = registrableDomain(host)
  const findings = []
  const add = (weight, title, detail) => findings.push({ weight, title, detail })

  if (url.protocol === "http:" && /^http:/i.test(raw)) add(15, "No encryption", "The link uses http, so anything typed there can be read in transit.")
  const isIp = /^\d+\.\d+\.\d+\.\d+$/.test(host) || host.startsWith("[")
  if (isIp) add(40, "Raw IP address", "Real companies link to a domain name, not a number.")
  if (url.username || url.password) add(50, "Misleading @ in the link", `Everything before the @ is ignored. The link really goes to ${host}.`)
  if (host.split(".").some((label) => label.startsWith("xn--"))) add(35, "Look-alike characters", "The domain uses non-Latin characters that can imitate a familiar name.")
  if (SHORTENERS.has(domain)) add(25, "Shortened link", "The real destination is hidden. Expand it before opening.")
  if (!isIp && ABUSED_TLDS.has(host.split(".").at(-1))) add(15, "Often-abused domain ending", `.${host.split(".").at(-1)} domains are common in phishing campaigns.`)
  if (!isIp && host.split(".").length > 4) add(15, "Many subdomains", "Long chains of subdomains are used to push the real domain out of view.")
  if (url.port && !["80", "443"].includes(url.port)) add(10, "Unusual port", `The link uses port ${url.port}.`)
  if ((domain.match(/-/g) || []).length >= 2) add(10, "Several hyphens in the domain", "Hyphen-joined words are common in throwaway phishing domains.")
  if (raw.length > 150) add(5, "Very long link", "Length is sometimes used to hide the destination.")
  if (/%[0-9a-f]{2}.*%[0-9a-f]{2}.*%[0-9a-f]{2}/i.test(url.hostname + url.pathname)) add(5, "Heavily encoded path", "Encoding can hide what the link contains.")
  const nested = decodeURIComponent(url.search.replace(/%(?![0-9a-f]{2})/gi, "%25").replace(/\+/g, " ").replace(/%[89a-f][0-9a-f]/gi, "")).match(/https?:\/\/([^/?&#\s]+)/i)
  if (nested && registrableDomain(nested[1].toLowerCase()) !== domain) add(20, "Redirects elsewhere", `The link carries another address inside it: ${nested[1]}.`)

  if (!isIp) {
    const name = domain.split(".")[0]
    for (const [brand, official] of Object.entries(BRANDS)) {
      if (official.includes(domain)) break
      const near = brand.length > 4 && name !== brand && (editDistance(name, brand) === 1 || unLeet(name) === brand)
      if (near) add(50, `Imitates ${brand}`, `"${name}" is a near-miss spelling of ${brand}. The real site is ${official[0]}.`)
      else if (new RegExp(`(^|[.-])${brand}([.-]|$)`).test(host)) add(40, `Uses the ${brand} name`, `The real site is ${official[0]}, but this link belongs to ${domain}.`)
      else continue
      break
    }
    if (/(^|[/.\-_?=])(login|signin|verify|secure|account|update|confirm|password|wallet|billing|unlock)([/.\-_?=]|$)/i.test(host + url.pathname) && findings.length)
      add(10, "Asks you to sign in or verify", "Combined with the signs above, this is typical of credential theft.")
  }
  return { host, domain, findings }
}

export function analyzeUrl(input) {
  const result = urlFindings(input)
  if (!result) return null
  return { host: result.host, domain: result.domain, ...verdict(result.findings) }
}

const PHRASES = [
  [20, "Pressure to act fast", /\b(urgent|immediately|within \d+ (hours?|minutes?)|act now|final (notice|warning)|expires? (today|soon)|last chance)\b/i, "Urgency is meant to stop you from checking."],
  [20, "Threat to your account", /\b(account|access|mailbox|payment|package)\b[^.!?\n]{0,40}\b(suspend|clos|lock|terminat|restrict|limit|disabl|held|on hold)\w*/i, "Threats of losing access are the most common phishing hook."],
  [30, "Asks for sensitive details", /\b(confirm|verify|provide|enter|update|reply with|send)\b[^.!?\n]{0,50}\b(password|passcode|pin|ssn|social security|card number|cvv|bank details|billing|credentials|identity|one[- ]time code)\b/i, "Legitimate senders do not ask for these by message."],
  [30, "Gift cards, crypto or wire transfer", /\b(gift cards?|wire transfer|bitcoin|crypto(currency)?|western union|moneygram)\b/i, "Payment methods that cannot be reversed are a strong scam sign."],
  [25, "Unexpected prize or money", /\b(you('ve| have)? won|lottery|inheritance|prize|unclaimed (funds|refund)|tax refund)\b/i, "Offers that seem too good are bait."],
  [10, "Generic greeting", /^\s*(dear|hello|hi) (customer|user|sir|madam|member|client|account holder|valued)/im, "The sender does not seem to know your name."],
  [15, "Asks for secrecy", /\b(keep this (confidential|between us)|don'?t tell|do not (share|discuss) this)\b/i, "Secrecy is used to stop you from asking someone."],
  [10, "Pushes an attachment", /\b(open|download|see|view)\b[^.!?\n]{0,30}\b(attach(ed|ment)|invoice\.(zip|html?|exe|iso))\b/i, "Unexpected attachments can carry malware."],
]

export function analyzeMessage(body, sender = "") {
  const findings = PHRASES.filter(([, , pattern]) => pattern.test(body)).map(([weight, title, pattern, detail]) => ({
    weight, title, detail: `${detail} Found: "${body.match(pattern)[0].trim().slice(0, 80)}"`,
  }))
  const links = [...new Set(body.match(/https?:\/\/[^\s<>"')\]]+/gi) || [])].slice(0, 30)
  let worst = null
  for (const link of links) {
    const result = analyzeUrl(link)
    if (result && (!worst || result.score > worst.score)) worst = { ...result, link }
  }
  if (worst?.findings.length) findings.push({ weight: worst.score, title: "Suspicious link", detail: `${worst.host}: ${worst.findings.map((f) => f.title.toLowerCase()).join(", ")}.` })
  for (const [, href, label] of body.matchAll(/<a\s[^>]*href=["']?(https?:\/\/[^"'\s>]+)[^>]*>\s*(?:<[^>]+>\s*)*(?:https?:\/\/)?([a-z0-9.-]+\.[a-z]{2,})/gi)) {
    let target
    try {
      target = registrableDomain(new URL(href).hostname.toLowerCase())
    } catch {
      continue
    }
    if (target !== registrableDomain(label.toLowerCase())) {
      findings.push({ weight: 45, title: "Link text does not match its destination", detail: `Shows ${label} but opens ${target}.` })
      break
    }
  }
  const address = sender.match(/@([a-z0-9.-]+)/i)?.[1].toLowerCase()
  if (address) {
    const domain = registrableDomain(address)
    const senderCheck = analyzeUrl(`https://${address}`)
    const brand = Object.keys(BRANDS).find((b) => new RegExp(`\\b${b}\\b`, "i").test(`${sender.replace(/<.*>/, "")} ${body}`))
    if (senderCheck?.findings.length) findings.push({ weight: Math.min(50, senderCheck.score), title: "Suspicious sender domain", detail: `${address}: ${senderCheck.findings.map((f) => f.title.toLowerCase()).join(", ")}.` })
    else if (brand && !BRANDS[brand].includes(domain)) findings.push({ weight: 25, title: "Sender does not match the brand", detail: `The message mentions ${brand} but came from ${domain}.` })
  }
  return { ...verdict(findings), links: links.length }
}
