/** Checks a password against Have I Been Pwned. Only the first 5 characters of its SHA-1 leave the browser. */
export async function countPasswordLeaks(password) {
  const digest = await crypto.subtle.digest("SHA-1", new TextEncoder().encode(password))
  const hash = Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("").toUpperCase()
  const res = await fetch(`https://api.pwnedpasswords.com/range/${hash.slice(0, 5)}`, { headers: { "Add-Padding": "true" } })
  if (!res.ok) throw new Error(`Have I Been Pwned answered ${res.status}`)
  const line = (await res.text()).split(/\r?\n/).find((l) => l.startsWith(hash.slice(5)))
  return line ? Number(line.split(":")[1]) : 0
}

export async function breachesForDomain(domain) {
  const res = await fetch(`https://haveibeenpwned.com/api/v3/breaches?domain=${encodeURIComponent(domain)}`)
  if (!res.ok) throw new Error(`Have I Been Pwned answered ${res.status}`)
  return (await res.json()).sort((a, b) => b.BreachDate.localeCompare(a.BreachDate))
}
