export function cleanDomain(input) {
  const host = input.trim().toLowerCase().replace(/^[a-z]+:\/\//, "").replace(/^.*@/, "").replace(/[/:?#].*$/, "").replace(/\.$/, "")
  return /^(?=.{4,253}$)([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z][a-z0-9-]{0,61}[a-z0-9]$/.test(host) ? host : null
}

export async function lookup(name, type) {
  const res = await fetch(`https://cloudflare-dns.com/dns-query?name=${encodeURIComponent(name)}&type=${type}`, { headers: { accept: "application/dns-json" } })
  if (!res.ok) throw new Error(`DNS lookup failed (${res.status})`)
  const data = await res.json()
  const code = { A: 1, NS: 2, MX: 15, TXT: 16, AAAA: 28, CAA: 257 }[type]
  return {
    status: data.Status, secure: Boolean(data.AD),
    records: (data.Answer || []).filter((a) => a.type === code).map((a) => (type === "TXT" ? a.data.replace(/^"|"$/g, "").replace(/"\s*"/g, "") : a.data)),
  }
}

/** Turns raw DNS answers into pass / warn / fail findings. */
export function assessDns({ a, aaaa, mx, txt, dmarc, caa, mtaSts }) {
  const findings = []
  const add = (status, title, detail) => findings.push({ status, title, detail })
  const receives = mx.records.some((r) => !/^0 \.?$/.test(r.trim()))
  const spf = txt.records.filter((r) => /^v=spf1(\s|$)/i.test(r))
  if (spf.length > 1) add("fail", "SPF", "There is more than one SPF record, so receivers ignore them all.")
  else if (!spf.length) add("fail", "SPF", "No SPF record. Anyone can send email that claims to be from this domain.")
  else if (/\+?all\b/i.test(spf[0].replace(/[-~?]all\b/i, ""))) add("fail", "SPF", "The record ends in +all, which allows every server to send.")
  else if (/-all\b/i.test(spf[0])) add("pass", "SPF", "Only listed servers may send, and others are rejected.")
  else if (/~all\b/i.test(spf[0]) || /redirect=/i.test(spf[0])) add("pass", "SPF", "Listed servers may send. Others are marked as suspicious.")
  else add("warn", "SPF", "The record does not say what to do with unlisted servers. End it with ~all or -all.")

  const policy = dmarc.records.find((r) => /^v=DMARC1/i.test(r))
  const p = policy?.match(/;\s*p\s*=\s*(\w+)/i)?.[1].toLowerCase()
  if (!policy) add("fail", "DMARC", "No DMARC record. Receivers have no instruction for forged email.")
  else if (p === "reject" || p === "quarantine") add("pass", "DMARC", `Forged email is set to ${p}.`)
  else add("warn", "DMARC", "The policy is p=none, so forged email is only reported and still delivered.")

  if (receives) add(mtaSts.records.some((r) => /^v=STSv1/i.test(r)) ? "pass" : "warn", "MTA-STS", mtaSts.records.length ? "Incoming mail must be encrypted." : "Not published. Incoming mail could be downgraded to plain text.")
  add(a.secure ? "pass" : "warn", "DNSSEC", a.secure ? "DNS answers are signed and verified." : "DNS answers are not signed, so they could be forged.")
  add(caa.records.length ? "pass" : "warn", "CAA", caa.records.length ? "Only named authorities may issue certificates." : "Any certificate authority may issue for this domain.")
  add(aaaa.records.length ? "pass" : "info", "IPv6", aaaa.records.length ? "Reachable over IPv6." : "No IPv6 address. This is not a security problem.")
  const graded = findings.filter((f) => f.status !== "info")
  const score = Math.round((graded.reduce((s, f) => s + (f.status === "pass" ? 1 : f.status === "warn" ? 0.5 : 0), 0) / graded.length) * 100)
  return { score, findings, addresses: [...a.records, ...aaaa.records], mail: receives ? mx.records : [] }
}

export async function auditDomain(domain) {
  const [a, aaaa, mx, txt, dmarc, caa, mtaSts] = await Promise.all([
    lookup(domain, "A"), lookup(domain, "AAAA"), lookup(domain, "MX"), lookup(domain, "TXT"),
    lookup(`_dmarc.${domain}`, "TXT"), lookup(domain, "CAA"), lookup(`_mta-sts.${domain}`, "TXT"),
  ])
  if (a.status === 3) throw new Error(`${domain} does not exist`)
  if (a.status !== 0) throw new Error(`DNS for ${domain} is not answering correctly`)
  return assessDns({ a, aaaa, mx, txt, dmarc, caa, mtaSts })
}
