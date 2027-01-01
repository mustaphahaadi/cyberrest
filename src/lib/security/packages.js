const exact = (v) => /^\d+(\.\d+)*([-+.a-z0-9]*)?$/i.test(v)

/** Reads a dependency file and returns { packages: [{ name, version, ecosystem }], skipped }. */
export function parseManifest(filename, text) {
  const found = new Map()
  let skipped = 0
  const add = (ecosystem, name, version) => {
    if (!name || !version || !exact(version)) skipped++
    else found.set(`${ecosystem}:${name}@${version}`, { ecosystem, name, version })
  }
  const base = filename.toLowerCase().split(/[\\/]/).at(-1)

  if (base.endsWith(".json")) {
    let json
    try {
      json = JSON.parse(text)
    } catch {
      throw new Error("That file is not valid JSON")
    }
    if (json.packages && json.lockfileVersion) {
      for (const [path, info] of Object.entries(json.packages))
        if (path && !info.link) add("npm", info.name || path.split("node_modules/").at(-1), info.version)
    } else if (json.lockfileVersion && json.dependencies) {
      const walk = (deps) => Object.entries(deps || {}).forEach(([name, info]) => {
        add("npm", name, info.version)
        walk(info.dependencies)
      })
      walk(json.dependencies)
    } else if (json.dependencies || json.devDependencies) {
      // A manifest only has ranges, so the lowest allowed version is checked.
      for (const [name, range] of Object.entries({ ...json.dependencies, ...json.devDependencies })) add("npm", name, String(range).replace(/^[\^~]|^>=\s*/, ""))
    } else throw new Error("No dependencies found in that JSON file")
  } else if (base === "yarn.lock") {
    for (const [, name, version] of text.matchAll(/^"?(@?[^@\s"]+)@[^\n]*:\n\s+version:?\s+"?([^"\s]+)"?/gm)) add("npm", name, version)
  } else if (base === "go.sum" || base === "go.mod") {
    for (const [, name, version] of text.matchAll(/^\s*(?:require\s+)?([\w.-]+\.[\w.-]+\/\S+)\s+v([^\s/]+)/gm)) add("Go", name, version)
  } else if (base === "cargo.lock" || base === "poetry.lock") {
    for (const [, name, version] of text.matchAll(/\[\[package\]\]\s+name = "([^"]+)"\s+version = "([^"]+)"/g)) add(base === "cargo.lock" ? "crates.io" : "PyPI", name, version)
  } else if (/requirements.*\.txt$/.test(base)) {
    for (const line of text.split("\n")) {
      const clean = line.replace(/\s*(#|;|--hash).*$/, "").trim().replace(/\s*\\$/, "")
      if (!clean || clean.startsWith("-")) continue
      const match = clean.match(/^([\w.-]+)(?:\[[^\]]*\])?\s*==\s*([^\s,]+)$/)
      add("PyPI", match?.[1], match?.[2])
    }
  } else throw new Error("Unsupported file. Use package-lock.json, package.json, yarn.lock, requirements.txt, poetry.lock, Cargo.lock, go.mod or go.sum.")

  if (!found.size) throw new Error("No packages with exact versions were found in that file")
  return { packages: [...found.values()], skipped }
}

const LEVELS = { CRITICAL: "critical", HIGH: "high", MODERATE: "medium", MEDIUM: "medium", LOW: "low" }

export function summarizeVuln(vuln, pkg) {
  const fixes = (vuln.affected || []).filter((a) => a.package?.name.toLowerCase() === pkg.name.toLowerCase())
    .flatMap((a) => a.ranges || []).filter((r) => r.type !== "GIT").flatMap((r) => r.events || []).map((e) => e.fixed).filter(Boolean)
  return {
    id: vuln.id, alias: vuln.aliases?.find((a) => a.startsWith("CVE-")), pkg: pkg.name, version: pkg.version,
    summary: vuln.summary || vuln.details?.split("\n")[0].slice(0, 200) || "No description",
    severity: LEVELS[vuln.database_specific?.severity?.toUpperCase?.()] || "unrated", fixed: nearestFix(pkg.version, fixes),
  }
}

const parts = (v) => v.split(/[.+-]/).map((p) => parseInt(p, 10) || 0)
export function compareVersions(a, b) {
  const [x, y] = [parts(a), parts(b)]
  for (let i = 0; i < Math.max(x.length, y.length); i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) - (y[i] || 0)
  return 0
}
const nearestFix = (current, fixes) => fixes.filter((f) => compareVersions(f, current) > 0).sort(compareVersions)[0] || null

async function osv(path, body) {
  const res = await fetch(`https://api.osv.dev/v1/${path}`, body && { method: "POST", body: JSON.stringify(body) })
  if (!res.ok) throw new Error(`OSV.dev answered ${res.status}`)
  return res.json()
}

export async function checkPackages(packages, onProgress = () => {}) {
  const hits = []
  for (let i = 0; i < packages.length; i += 500) {
    const chunk = packages.slice(i, i + 500)
    const { results } = await osv("querybatch", { queries: chunk.map((p) => ({ version: p.version, package: { name: p.name, ecosystem: p.ecosystem } })) })
    results.forEach((r, n) => r.vulns?.forEach((v) => hits.push({ id: v.id, pkg: chunk[n] })))
    onProgress(Math.min(60, Math.round(((i + chunk.length) / packages.length) * 60)))
  }
  const ids = [...new Set(hits.map((h) => h.id))]
  const details = new Map()
  for (let i = 0; i < ids.length; i += 8) {
    const batch = await Promise.all(ids.slice(i, i + 8).map((id) => osv(`vulns/${encodeURIComponent(id)}`)))
    batch.forEach((v) => details.set(v.id, v))
    onProgress(60 + Math.round((Math.min(ids.length, i + 8) / ids.length) * 40))
  }
  const order = ["critical", "high", "medium", "low", "unrated"]
  return hits.map((h) => summarizeVuln(details.get(h.id), h.pkg)).sort((a, b) => order.indexOf(a.severity) - order.indexOf(b.severity))
}
