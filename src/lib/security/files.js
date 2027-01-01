const starts = (bytes, ...magic) => magic.every((b, i) => bytes[i] === b)
const ascii = (bytes, offset, length) => String.fromCharCode(...bytes.subarray(offset, offset + length))

export function detectType(bytes) {
  if (starts(bytes, 0x4d, 0x5a)) return { type: "Windows program", exts: ["exe", "dll", "sys", "scr", "ocx", "cpl", "com"], executable: true }
  if (starts(bytes, 0x7f, 0x45, 0x4c, 0x46)) return { type: "Linux program", exts: ["", "so", "o", "elf", "bin", "appimage", "ko"], executable: true }
  if (starts(bytes, 0xcf, 0xfa, 0xed, 0xfe) || starts(bytes, 0xce, 0xfa, 0xed, 0xfe)) return { type: "macOS program", exts: ["", "dylib", "o"], executable: true }
  if (starts(bytes, 0x25, 0x50, 0x44, 0x46)) return { type: "PDF", exts: ["pdf"] }
  if (starts(bytes, 0x50, 0x4b, 3, 4)) return { type: "ZIP container", exts: ["zip", "docx", "xlsx", "pptx", "docm", "xlsm", "pptm", "jar", "apk", "odt", "ods", "odp", "epub", "xpi", "whl", "ipa", "nupkg", "vsix", "crx"], zip: true }
  if (starts(bytes, 0xd0, 0xcf, 0x11, 0xe0)) return { type: "Legacy Office document or installer", exts: ["doc", "xls", "ppt", "msi", "msg"], ole: true }
  if (starts(bytes, 0x89, 0x50, 0x4e, 0x47)) return { type: "PNG image", exts: ["png"] }
  if (starts(bytes, 0xff, 0xd8, 0xff)) return { type: "JPEG image", exts: ["jpg", "jpeg", "jfif"] }
  if (ascii(bytes, 0, 4) === "GIF8") return { type: "GIF image", exts: ["gif"] }
  if (starts(bytes, 0x1f, 0x8b)) return { type: "GZIP archive", exts: ["gz", "tgz"] }
  if (ascii(bytes, 0, 4) === "Rar!") return { type: "RAR archive", exts: ["rar"] }
  if (starts(bytes, 0x37, 0x7a, 0xbc, 0xaf)) return { type: "7-Zip archive", exts: ["7z"] }
  if (starts(bytes, 0x4c, 0, 0, 0, 1, 0x14, 2, 0)) return { type: "Windows shortcut", exts: ["lnk"], shortcut: true }
  if (starts(bytes, 0x23, 0x21)) return { type: "Script", exts: null, script: true }
  if (bytes.length > 0x8006 && ascii(bytes, 0x8001, 5) === "CD001") return { type: "Disk image", exts: ["iso", "img"] }
  return { type: null, exts: null }
}

/** Bits per byte: about 4–5 for text, close to 8 for compressed or encrypted data. */
export function entropy(bytes) {
  if (!bytes.length) return 0
  const counts = new Uint32Array(256)
  for (const byte of bytes) counts[byte]++
  let bits = 0
  for (const count of counts) if (count) bits -= (count / bytes.length) * Math.log2(count / bytes.length)
  return bits
}

const SCRIPT_EXTS = ["js", "jse", "vbs", "vbe", "wsf", "hta", "ps1", "bat", "cmd", "sh", "py", "scr", "lnk", "jar", "reg"]
// Split so that antivirus software does not flag this source file or the built bundle.
const EICAR = ["X5O!P%@AP[4\\PZX54(P^)7CC)7}$", "EICAR-STANDARD-ANTIVIRUS-TEST-FILE!$H+H*"].join("")

const PATTERNS = [
  ["high", "Runs hidden PowerShell", /powershell[^\n]{0,200}(-e(nc|ncodedcommand)?\s+[A-Za-z0-9+/=]{20,}|-w(indowstyle)?\s+hidden)/i, "Encoded or hidden PowerShell is a common way to start malware."],
  ["high", "Downloads and runs code", /(IEX|Invoke-Expression)[\s\S]{0,80}(DownloadString|Invoke-WebRequest|iwr)|(curl|wget)[^\n|]{0,200}\|\s*(sudo\s+)?(ba|z)?sh\b/i, "Fetches code from the internet and runs it straight away."],
  ["high", "Deletes backups", /vssadmin(\.exe)?\s+delete\s+shadows|wbadmin\s+delete\s+catalog|bcdedit[^\n]{0,60}recoveryenabled\s+no/i, "Ransomware does this to stop recovery."],
  ["high", "Reverse shell", /\/dev\/tcp\/\d|\bnc(at)?\s+(-\w+\s+)*-e\s|socket\.socket[\s\S]{0,300}(subprocess|pty\.spawn|os\.dup2)/i, "Gives someone else remote control."],
  ["medium", "Process injection functions", /WriteProcessMemory[\s\S]*CreateRemoteThread|CreateRemoteThread[\s\S]*WriteProcessMemory/, "Used to hide code inside other programs. Debuggers use them too."],
  ["medium", "Obfuscated script", /eval\s*\(\s*(atob|unescape|String\.fromCharCode|function\s*\(p,\s*a,\s*c,\s*k)|exec\s*\(\s*(base64\.b64decode|__import__)/i, "The script hides what it really does."],
  ["medium", "Starts with the system", /CurrentVersion\\Run\b|schtasks(\.exe)?\s+\/create|crontab\s+-/i, "Sets itself to run again later. Installers may do this too."],
]

export function inspectFile(name, bytes) {
  const findings = []
  const add = (severity, title, detail) => findings.push({ severity, title, detail })
  const kind = detectType(bytes)
  const parts = name.toLowerCase().split(".")
  const ext = parts.length > 1 ? parts.at(-1) : ""
  const text = new TextDecoder("latin1").decode(bytes)
  // Windows programs store many strings as UTF-16; dropping NULs makes them searchable.
  const searchable = kind.executable || kind.ole ? text.replaceAll("\0", "") : text
  const bits = entropy(bytes)

  if (text.startsWith(EICAR)) add("critical", "EICAR test file", "The standard harmless file used to check that scanners work.")
  if (kind.exts && !kind.exts.includes(ext)) add(kind.executable ? "critical" : "medium", "Extension does not match the contents", `Named .${ext || "(none)"} but the file is a ${kind.type}.`)
  if (parts.length > 2 && [...SCRIPT_EXTS, "exe"].includes(ext) && ["pdf", "doc", "docx", "xls", "xlsx", "jpg", "png", "txt", "zip"].includes(parts.at(-2)))
    add("high", "Double extension", `Made to look like a .${parts.at(-2)} file, but it runs as .${ext}.`)
  if (/[\u202a-\u202e\u2066-\u2069]/.test(name)) add("critical", "Hidden text direction in the name", "The name contains characters that reverse how it is shown.")
  if (kind.shortcut) add("medium", "Windows shortcut", "Shortcuts sent by others can start any command.")
  for (const [severity, title, pattern, detail] of PATTERNS) if (pattern.test(searchable)) add(severity, title, detail)
  if (kind.zip) {
    if (/vbaProject\.bin/.test(text)) add("medium", "Contains Office macros", "Only enable macros if you trust the sender.")
    // Central directory entries: signature, 42 fixed bytes, then the file name.
    // eslint-disable-next-line no-control-regex
    const inner = [...text.matchAll(/PK\x01\x02[\s\S]{42}([\x20-\x7e]{1,200}?)(?=PK|[^\x20-\x7e])/g)].map((m) => m[1])
    const risky = inner.find((entry) => /\.(exe|scr|js|jse|vbs|vbe|wsf|hta|ps1|bat|cmd|lnk)$/i.test(entry))
    if (risky && ext === "zip") add("medium", "Archive holds a program or script", risky)
  }
  if (kind.ole && /(V\0B\0A|_VBA_PROJECT|AutoOpen|Document_Open|Workbook_Open)/.test(text)) add("medium", "Contains Office macros", "Only enable macros if you trust the sender.")
  if (kind.type === "PDF") {
    if (/\/Launch\b/.test(text)) add("high", "PDF can start programs", "Uses a /Launch action.")
    if (/\/(JavaScript|JS)\b/.test(text)) add("medium", "PDF contains JavaScript", "Forms sometimes need this. Most documents do not.")
  }
  if (kind.executable) {
    if (bits > 7.2) add("medium", "Packed or encrypted program", `Entropy is ${bits.toFixed(2)} of 8. Packing hides code from scanners, though some installers do it too.`)
    else add("info", "This is a program", "Only run it if you trust where it came from.")
  } else if (kind.script || SCRIPT_EXTS.includes(ext)) add("info", "This is a script", "It runs commands when opened.")

  const order = ["critical", "high", "medium", "low", "info"]
  findings.sort((a, b) => order.indexOf(a.severity) - order.indexOf(b.severity))
  return { type: kind.type || (ext ? `.${ext} file` : "Unknown"), entropy: bits, findings, worst: findings[0]?.severity || "clean" }
}
