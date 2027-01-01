import { SECURITY_TOOLS } from "../data/tools"

export const toolTitle = (id) => SECURITY_TOOLS.find((t) => t.id === id)?.title || id
export const toolPath = (id) => SECURITY_TOOLS.find((t) => t.id === id)?.path

/** Groups daily counts (UTC) into at most ~31 bars, filling days without activity with zero. */
export function fillDays(byDay, days, now = Date.now()) {
  const counts = new Map(byDay.map((d) => [d.day, d.n]))
  const size = days > 31 ? 7 : 1
  const bars = []
  for (let offset = days - 1; offset >= 0; offset -= size) {
    let value = 0
    for (let i = 0; i < size && offset - i >= 0; i++) value += counts.get(new Date(now - (offset - i) * 86400000).toISOString().slice(0, 10)) || 0
    const key = new Date(now - offset * 86400000).toISOString().slice(0, 10)
    bars.push({ key, label: new Date(`${key}T12:00:00Z`).toLocaleDateString(undefined, { month: "short", day: "numeric", timeZone: "UTC" }), value })
  }
  return bars
}
