import { useMemo, useState } from "react"
import { Empty, ErrorNote, SeverityBadge, ToolHeader } from "@/components/tool-kit"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { useApi } from "@/lib/api"
import { formatDateTime } from "@/lib/format"

export default function SecurityNews() {
  const { data, error, loading, reload } = useApi("/news")
  const [query, setQuery] = useState("")
  const [ransomware, setRansomware] = useState(false)
  const [shown, setShown] = useState(20)
  const items = useMemo(() => {
    const q = query.trim().toLowerCase()
    return (data?.items || []).filter((i) => (!ransomware || i.ransomware) && (!q || `${i.id} ${i.title} ${i.vendor} ${i.product}`.toLowerCase().includes(q)))
  }, [data, query, ransomware])
  return (
    <div className="space-y-6">
      <ToolHeader title="Security News">Vulnerabilities attackers are using right now, from the US cyber agency CISA. If you use one of these products, update it.</ToolHeader>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
        <Input type="search" aria-label="Search" placeholder="Search by product, vendor or CVE" className="sm:max-w-sm" value={query} onChange={(e) => { setQuery(e.target.value); setShown(20) }} />
        <div className="flex items-center gap-2"><Switch id="ransom" checked={ransomware} onCheckedChange={setRansomware} /><Label htmlFor="ransom">Used in ransomware only</Label></div>
        {data && <span className="text-xs text-muted-foreground sm:ml-auto">Updated {formatDateTime(data.fetched)}</span>}
      </div>
      {loading && <Empty>Loading the latest advisories...</Empty>}
      {error && <div className="space-y-3"><ErrorNote>{error}</ErrorNote><Button variant="outline" onClick={reload}>Try again</Button></div>}
      {data && items.length === 0 && <Empty>Nothing matches your search.</Empty>}
      <div className="grid gap-4 md:grid-cols-2">
        {items.slice(0, shown).map((i) => (
          <Card key={i.id}>
            <CardHeader>
              <div className="flex flex-wrap items-center gap-2"><SeverityBadge level="info">{i.added}</SeverityBadge>{i.ransomware && <SeverityBadge level="high">Ransomware</SeverityBadge>}</div>
              <CardTitle className="text-base leading-snug">{i.title}</CardTitle>
              <CardDescription>{i.vendor} · {i.product}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              <p className="text-muted-foreground">{i.summary}</p>
              <a className="text-primary underline" href={`https://nvd.nist.gov/vuln/detail/${encodeURIComponent(i.id)}`} target="_blank" rel="noopener noreferrer">{i.id} details</a>
            </CardContent>
          </Card>
        ))}
      </div>
      {items.length > shown && <Button variant="outline" onClick={() => setShown(shown + 20)}>Show more</Button>}
    </div>
  )
}
