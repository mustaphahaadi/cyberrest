import { useState } from "react"
import { Download } from "lucide-react"
import { CodeBlock, CopyButton, ErrorNote, Notice, ToolHeader, useAction } from "@/components/tool-kit"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { recordRun } from "@/lib/api"
import { downloadFile } from "@/lib/format"
import { buildTunnel, validateTunnel } from "@/lib/security/wireguard"

function Config({ title, file, text }) {
  return (
    <Card>
      <CardHeader className="flex-row flex-wrap items-center justify-between gap-2 space-y-0">
        <CardTitle className="text-base">{title}</CardTitle>
        <div className="flex gap-2">
          <CopyButton text={text} />
          <Button size="sm" variant="outline" className="gap-1.5" onClick={() => downloadFile(file, text)}><Download className="h-3.5 w-3.5" /> {file}</Button>
        </div>
      </CardHeader>
      <CardContent><CodeBlock>{text}</CodeBlock></CardContent>
    </Card>
  )
}

export default function VpnManager() {
  const [form, setForm] = useState({ endpoint: "", port: "51820", subnet: "10.8.0", clients: "2", dns: "1.1.1.1", fullTunnel: true })
  const [result, setResult] = useState(null)
  const field = (id, label, props) => (
    <div className="space-y-2">
      <Label htmlFor={id}>{label}</Label>
      <Input id={id} value={form[id]} onChange={(e) => setForm({ ...form, [id]: e.target.value })} {...props} />
    </div>
  )
  const build = useAction(async (e) => {
    e.preventDefault()
    const options = { ...form, clients: Number(form.clients) }
    const problem = validateTunnel(options)
    if (problem) throw new Error(problem)
    setResult(await buildTunnel(options))
    recordRun("vpn-manager", `Generated a WireGuard setup for ${options.clients} devices`)
  })
  return (
    <div className="space-y-6">
      <ToolHeader title="VPN Manager" privacy="Keys are created on this device. They are not saved, so download the files before you leave.">
        Create a WireGuard VPN: one file for your server and one for each device.
      </ToolHeader>
      <Card>
        <CardHeader><CardTitle className="text-lg">Tunnel settings</CardTitle><CardDescription>You need a server you control with a public address.</CardDescription></CardHeader>
        <CardContent>
          <form onSubmit={build.run} className="space-y-4">
            <ErrorNote>{build.error}</ErrorNote>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {field("endpoint", "Server address", { required: true, placeholder: "vpn.example.com" })}
              {field("port", "Port", { inputMode: "numeric", required: true })}
              {field("clients", "Devices", { type: "number", min: 1, max: 50, required: true })}
              {field("subnet", "Private range (first three parts)", { required: true })}
              {field("dns", "DNS server (optional)")}
              <div className="flex items-center gap-3 self-end pb-2">
                <Switch id="full" checked={form.fullTunnel} onCheckedChange={(fullTunnel) => setForm({ ...form, fullTunnel })} />
                <Label htmlFor="full">Send all traffic through the VPN</Label>
              </div>
            </div>
            <Button type="submit" disabled={build.busy}>Generate</Button>
          </form>
        </CardContent>
      </Card>
      {result && (
        <>
          <Notice tone="warning">These files contain private keys. Give each device only its own file. On the server, save the first one as /etc/wireguard/wg0.conf and run <code>wg-quick up wg0</code>. {form.fullTunnel && "Sending all traffic also needs IP forwarding and NAT turned on there."}</Notice>
          <Config title="Server" file="wg0.conf" text={result.server} />
          {result.clients.map((c) => <Config key={c.name} title={c.name} file={`${c.name}.conf`} text={c.config} />)}
        </>
      )}
    </div>
  )
}
