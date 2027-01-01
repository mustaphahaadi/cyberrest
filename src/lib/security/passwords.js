const COMMON = ("password passwort passw0rd admin administrator welcome login letmein master monkey dragon shadow sunshine princess football baseball " +
  "soccer hockey superman batman iloveyou trustno1 secret hello freedom whatever qazwsx michael jennifer jordan charlie daniel jessica ashley " +
  "thomas robert matthew andrew joshua hunter killer pepper ginger summer winter spring autumn monday friday january february march april june july " +
  "august september october november december london chelsea liverpool arsenal google facebook computer internet samsung starwars pokemon cookie " +
  "chocolate flower lovely access default guest test user root changeme security company office server service support cyberrest").split(" ")
const KEYBOARD = ["qwertyuiop", "asdfghjkl", "zxcvbnm", "1234567890", "qwertzuiop", "azertyuiop", "1qaz2wsx3edc4rfv"]
const LEET = { 0: "o", 1: "i", 3: "e", 4: "a", 5: "s", 7: "t", "@": "a", $: "s", "!": "i" }
const reverse = (s) => [...s].reverse().join("")
const KEY_RUNS = KEYBOARD.flatMap((k) => [k, reverse(k)])
const WEAK = 40
const STRONG = 64

const poolOf = (s) => (/[a-z]/.test(s) ? 26 : 0) + (/[A-Z]/.test(s) ? 26 : 0) + (/\d/.test(s) ? 10 : 0) + (/[ -/:-@[-`{-~]/.test(s) ? 33 : 0) + (/[^ -~]/.test(s) ? 100 : 0)

/** Finds the predictable part starting at i, as [length, bits, advice], or null. */
function patternAt(pwd, lower, plain, i) {
  let best = null
  const offer = (length, bits, advice) => { if (!best || length > best[0]) best = [length, bits, advice] }
  for (const word of COMMON) if (plain.startsWith(word, i) || lower.startsWith(word, i)) offer(word.length, 8, "Contains a very common word. Swapping letters for symbols does not hide it")
  for (const run of KEY_RUNS) {
    let n = 0
    while (i + n < lower.length && run.includes(lower.slice(i, i + n + 1))) n++
    if (n >= 4) offer(n, 6, "Follows keys that sit next to each other")
  }
  let same = 1
  while (pwd[i + same] === pwd[i]) same++
  if (same >= 3) offer(same, 7, "Repeats one character")
  const step = lower.charCodeAt(i + 1) - lower.charCodeAt(i)
  if (Math.abs(step) === 1 && /[a-z\d]/.test(lower[i])) {
    let n = 2
    while (lower.charCodeAt(i + n) - lower.charCodeAt(i + n - 1) === step) n++
    if (n >= 3) offer(n, 6, "Counts up or down, like abc or 321")
  }
  if (/^(19|20)\d\d/.test(pwd.slice(i))) offer(4, 7, "Contains a year")
  return best
}

const looksLikeWord = (s) => s.length >= 4 && !/[^aeiouy]{5}/i.test(s) && /^[A-Z]?[a-z]+$|^[A-Z]+$/.test(s) && (s.match(/[aeiouy]/gi)?.length || 0) / s.length >= 0.22

/**
 * Estimates how hard a password is to guess, in bits, for someone who tries common words and patterns first.
 * It is deliberately strict, and still only an estimate.
 */
export function estimateStrength(pwd) {
  if (!pwd) return { bits: 0, score: 0, label: "Weak", advice: [], seconds: 0 }
  const advice = new Set()
  // "abcabcabc" is no harder than "abc" plus a guess at the count.
  const block = pwd.match(/^(.+?)\1+$/)
  if (block && block[1].length > 1) {
    advice.add("Repeats the same block")
    return finish(estimateStrength(block[1]).bits + Math.log2(pwd.length / block[1].length), advice, pwd)
  }
  const lower = pwd.toLowerCase()
  const plain = [...lower].map((c) => LEET[c] || c).join("").padEnd(pwd.length)
  let bits = 0
  let rest = ""
  const separators = new Set()
  const flush = () => {
    const perChar = Math.log2(poolOf(rest) || 1)
    for (const part of rest.match(/[A-Za-z]+|[^A-Za-z]+/g) || []) {
      const full = part.length * perChar
      if (looksLikeWord(part)) bits += Math.min(full, Math.max(13, part.length * 2))
      // Using the same separator between words again adds almost nothing.
      else if (part.length === 1 && /[^A-Za-z\d]/.test(part) && separators.has(part)) bits += 1
      else bits += full
      separators.add(part)
    }
    rest = ""
  }
  for (let i = 0; i < pwd.length;) {
    const hit = patternAt(pwd, lower, plain, i)
    if (!hit) { rest += pwd[i++]; continue }
    flush()
    bits += hit[1]
    advice.add(hit[2])
    i += hit[0]
  }
  flush()
  return finish(bits, advice, pwd)
}

function finish(bits, advice, pwd) {
  const label = bits < WEAK ? "Weak" : bits < STRONG ? "Moderate" : "Strong"
  if (label !== "Strong") advice.add(pwd.length < 12 ? "Make it longer: 16 random characters, or five unrelated words" : "Use random characters, or add more unrelated words")
  return { bits, label, score: Math.min(100, Math.round((bits / 80) * 100)), advice: [...advice], seconds: 2 ** Math.min(bits - 1, 1000) / 1e10 }
}

export function describeDuration(seconds) {
  if (seconds < 1) return "less than a second"
  for (const [size, unit] of [[31557600, "year"], [86400, "day"], [3600, "hour"], [60, "minute"], [1, "second"]]) {
    if (seconds < size) continue
    const n = seconds / size
    if (unit === "year" && n >= 1e6) return "millions of years or more"
    const whole = Math.round(n)
    return `about ${whole.toLocaleString("en")} ${unit}${whole === 1 ? "" : "s"}`
  }
}

function randomInt(max) {
  const limit = Math.floor(2 ** 32 / max) * max
  const buffer = new Uint32Array(1)
  do crypto.getRandomValues(buffer)
  while (buffer[0] >= limit)
  return buffer[0] % max
}

export function characterSets({ lowercase, uppercase, numbers, symbols, excludeSimilar }) {
  return [lowercase && "abcdefghijklmnopqrstuvwxyz", uppercase && "ABCDEFGHIJKLMNOPQRSTUVWXYZ", numbers && "0123456789", symbols && "!@#$%^&*()_+~`|}{[]:;?><,./-="]
    .filter(Boolean).map((s) => (excludeSimilar ? s.replace(/[il1Lo0O|]/g, "") : s))
}

/** Random password with at least one character from every chosen set. */
export function generatePassword({ length, ...choices }) {
  const sets = characterSets(choices)
  if (!sets.length) throw new Error("Choose at least one kind of character")
  const charset = sets.join("")
  // Trying again keeps every allowed password equally likely; placing characters by hand would not.
  for (;;) {
    const password = Array.from({ length }, () => charset[randomInt(charset.length)]).join("")
    if (sets.every((s) => [...password].some((c) => s.includes(c)))) return password
  }
}
