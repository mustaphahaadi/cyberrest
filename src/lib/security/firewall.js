const CIDR = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})(?:\/(\d|[12]\d|3[0-2]))?$/

export function validateRule(rule) {
  if (!rule.name.trim()) return "Give the rule a name"
  if (/[^\w .,()/-]/.test(rule.name)) return "Use only letters, numbers, spaces and . , ( ) / - in the name"
  if (rule.protocol !== "icmp") {
    const match = rule.port.trim().match(/^(\d{1,5})(?:-(\d{1,5}))?$/)
    const [from, to] = match ? [Number(match[1]), Number(match[2] ?? match[1])] : []
    if (!match || from < 1 || to > 65535 || from > to) return "Enter a port from 1 to 65535, or a range such as 8000-8100"
  }
  const source = rule.source.trim()
  if (source && source.toLowerCase() !== "any") {
    const match = source.match(CIDR)
    if (!match || match.slice(1, 5).some((n) => Number(n) > 255)) return "Enter an IPv4 address or range such as 192.168.1.0/24, or leave it empty for any"
  }
  return null
}

const sourceOf = (r) => (r.source.trim() && r.source.trim().toLowerCase() !== "any" ? r.source.trim() : null)
export const isBroad = (r) => r.enabled && r.action === "allow" && r.direction === "inbound" && !sourceOf(r) && ["22", "23", "3389", "445", "3306", "5432", "6379", "27017", "5900", "9200"].includes(r.port.trim())

export function exportRules(format, rules, { inbound = "block", outbound = "allow" } = {}) {
  const active = rules.filter((r) => r.enabled)
  if (format === "nftables") {
    const line = (r) => {
      const match = [
        sourceOf(r) && `ip ${r.direction === "inbound" ? "saddr" : "daddr"} ${sourceOf(r)}`,
        r.protocol === "icmp" ? "meta l4proto { icmp, ipv6-icmp }" : `${r.protocol} dport ${r.port.trim()}`,
      ].filter(Boolean).join(" ")
      return `    ${match} ${r.action === "allow" ? "accept" : "drop"} comment "${r.name}"`
    }
    const chain = (name, hook, direction, policy, base) =>
      `  chain ${name} {\n    type filter hook ${hook} priority 0; policy ${policy === "block" ? "drop" : "accept"};\n${base}${active.filter((r) => r.direction === direction).map((r) => `${line(r)}\n`).join("")}  }`
    // Creating the table before deleting it makes the file safe to load repeatedly.
    return `#!/usr/sbin/nft -f\ntable inet cyberrest\ndelete table inet cyberrest\ntable inet cyberrest {\n${chain("input", "input", "inbound", inbound,
      '    ct state established,related accept\n    iif "lo" accept\n    icmpv6 type { nd-neighbor-solicit, nd-neighbor-advert, nd-router-advert } accept\n')}\n${chain("output", "output", "outbound", outbound,
      '    ct state established,related accept\n    oif "lo" accept\n    icmpv6 type { nd-neighbor-solicit, nd-neighbor-advert, nd-router-solicit } accept\n')}\n}\n`
  }
  if (format === "iptables") {
    const line = (r) => [
      "-A", r.direction === "inbound" ? "INPUT" : "OUTPUT", sourceOf(r) && `${r.direction === "inbound" ? "-s" : "-d"} ${sourceOf(r)}`,
      `-p ${r.protocol}`, r.protocol !== "icmp" && `--dport ${r.port.trim().replace("-", ":")}`,
      `-m comment --comment "${r.name}"`, `-j ${r.action === "allow" ? "ACCEPT" : "DROP"}`,
    ].filter(Boolean).join(" ")
    return `# Load with: sudo iptables-restore < rules.v4   (replaces all current IPv4 filter rules; IPv6 is not covered)\n*filter\n:INPUT ${inbound === "block" ? "DROP" : "ACCEPT"} [0:0]\n:FORWARD DROP [0:0]\n:OUTPUT ${outbound === "block" ? "DROP" : "ACCEPT"} [0:0]\n-A INPUT -m conntrack --ctstate ESTABLISHED,RELATED -j ACCEPT\n-A INPUT -i lo -j ACCEPT\n-A OUTPUT -m conntrack --ctstate ESTABLISHED,RELATED -j ACCEPT\n-A OUTPUT -o lo -j ACCEPT\n${active.map(line).join("\n")}\nCOMMIT\n`
  }
  const line = (r) => {
    if (r.protocol === "icmp") return `# "${r.name}": ufw cannot express ICMP rules here; edit /etc/ufw/before.rules`
    const peer = sourceOf(r) || "any"
    const [from, to] = r.direction === "inbound" ? [peer, "any"] : ["any", peer]
    return `ufw ${r.action === "allow" ? "allow" : "deny"} ${r.direction === "inbound" ? "in" : "out"} proto ${r.protocol} from ${from} to ${to} port ${r.port.trim().replace("-", ":")} comment '${r.name}'`
  }
  return `#!/bin/sh\nset -e\nufw default ${inbound === "block" ? "deny" : "allow"} incoming\nufw default ${outbound === "block" ? "deny" : "allow"} outgoing\n${active.map(line).join("\n")}\nufw enable\n`
}
