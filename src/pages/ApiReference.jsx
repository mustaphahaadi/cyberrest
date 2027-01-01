import { Link } from "react-router-dom"
import { Download } from "lucide-react"
import Footer from "../components/Footer"
import Navbar from "../components/Navbar"
import { CodeBlock } from "../components/tool-kit"
import { Badge } from "../components/ui/badge"
import { Button } from "../components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "../components/ui/card"
import spec from "../../public/api-spec.json"

const resolve = (node) => (node?.$ref ? node.$ref.slice(2).split("/").reduce((at, key) => at[key], spec) : node)
const typeOf = (schema) => (schema.enum ? schema.enum.join(" | ") : schema.type === "array" ? "list" : [].concat(schema.type).join(" or "))

function Fields({ title, schema }) {
  const target = resolve(schema.type === "array" ? resolve(schema).items : schema)
  return (
    <div>
      <h3 className="mb-1 text-sm font-semibold">{title}{schema.type === "array" && " (list of)"}</h3>
      <dl className="divide-y divide-border text-sm">
        {Object.entries(target.properties).map(([name, prop]) => (
          <div key={name} className="flex flex-wrap gap-x-3 py-1.5">
            <dt className="font-mono text-primary">{name}</dt>
            <dd className="text-muted-foreground">{typeOf(resolve(prop))}{target.required?.includes(name) && ", required"}{prop.maxLength && `, up to ${prop.maxLength} characters`}{prop.description && `. ${prop.description}`}</dd>
          </div>
        ))}
      </dl>
    </div>
  )
}

// Rendered from the same OpenAPI file people can download, so the two cannot disagree.
export default function ApiReference() {
  const base = `${window.location.origin}/api/v1`
  const operations = Object.entries(spec.paths).flatMap(([path, methods]) => Object.entries(methods).map(([method, op]) => ({ path, method, ...op })))
  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <main className="shell [--shell:56rem] space-y-8 py-16">
        <div className="space-y-3">
          <h1 className="font-display text-3xl font-bold">API Reference</h1>
          <p className="text-muted-foreground">{spec.info.description}</p>
          <div className="flex flex-wrap gap-2">
            <Button asChild size="sm"><Link to="/dashboard/settings?tab=api-keys">Create a key</Link></Button>
            {["json", "yaml"].map((ext) => <Button key={ext} asChild size="sm" variant="outline" className="gap-1.5"><a href={`/api-spec.${ext}`} download><Download className="h-3.5 w-3.5" /> OpenAPI {ext.toUpperCase()}</a></Button>)}
          </div>
        </div>
        <section className="space-y-3">
          <h2 className="font-display text-xl font-semibold">Sign in with a key</h2>
          <CodeBlock>{`curl ${base}/me \\\n  -H "Authorization: Bearer YOUR_KEY"`}</CodeBlock>
          <p className="text-sm text-muted-foreground">Errors return a matching HTTP status and a message: <code>{'{"error": "..."}'}</code></p>
        </section>
        {operations.map((op) => {
          const response = op.responses["200"].content["application/json"].schema
          return (
            <Card key={op.operationId} id={op.operationId}>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 font-mono text-base"><Badge variant={op.method === "get" ? "info" : "success"} className="uppercase">{op.method}</Badge>{op.path}</CardTitle>
                <CardDescription>{op.summary}. {op.description}</CardDescription>
              </CardHeader>
              <CardContent className="space-y-5">
                {op.parameters && <Fields title="Query" schema={{ type: "object", properties: Object.fromEntries(op.parameters.map((p) => [p.name, { ...p.schema, description: `${p.schema.minimum} to ${p.schema.maximum}, normally ${p.schema.default}` }])) }} />}
                {op.requestBody && <Fields title="Body" schema={op.requestBody.content["application/json"].schema} />}
                <Fields title="Returns" schema={response} />
              </CardContent>
            </Card>
          )
        })}
      </main>
      <Footer />
    </div>
  )
}
