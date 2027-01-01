import { useEffect, useState } from "react"
import { Link, useParams } from "react-router-dom"
import { ArrowRight, Search } from "lucide-react"
import Footer from "../components/Footer"
import Navbar from "../components/Navbar"
import { Empty } from "../components/tool-kit"
import { Button } from "../components/ui/button"
import { Input } from "../components/ui/input"
import { DOCS } from "../data/docs"

export default function DocsPage() {
  const { id } = useParams()
  const [query, setQuery] = useState("")
  const words = query.toLowerCase().split(/\s+/).filter(Boolean)
  const groups = DOCS.map((g) => ({ ...g, articles: g.articles.filter((a) => words.every((w) => `${g.group} ${a.title} ${a.body.join(" ")}`.toLowerCase().includes(w))) })).filter((g) => g.articles.length)
  useEffect(() => {
    if (id) document.getElementById(id)?.scrollIntoView()
  }, [id])
  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <main className="shell [--shell:48rem] space-y-12 py-16">
        <div className="space-y-4">
          <h1 className="font-display text-4xl font-bold">Documentation</h1>
          <p className="text-muted-foreground">How to use each part of CyberRest, and what it does with your data.</p>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input type="search" aria-label="Search documentation" placeholder="Search documentation" className="pl-9" value={query} onChange={(e) => setQuery(e.target.value)} />
          </div>
        </div>
        {groups.length === 0 && <Empty>No article matches. <Link className="text-primary underline" to="/contact">Ask us instead</Link>.</Empty>}
        {groups.map((g) => (
          <section key={g.group} className="space-y-3">
            <h2 className="font-display text-xl font-semibold">{g.group}</h2>
            {g.articles.map((a) => (
              <details key={a.id} id={a.id} open={a.id === id || undefined} className="group scroll-mt-24 rounded-md border border-border bg-card">
                <summary className="cursor-pointer px-5 py-4 font-medium hover:text-primary">{a.title}</summary>
                <div className="space-y-3 px-5 pb-5 text-sm leading-relaxed text-muted-foreground">
                  {a.body.map((p) => <p key={p}>{p}</p>)}
                  {a.to && <Button asChild variant="outline" size="sm" className="gap-1.5"><Link to={a.to}>{a.action} <ArrowRight className="h-3.5 w-3.5" /></Link></Button>}
                </div>
              </details>
            ))}
          </section>
        ))}
      </main>
      <Footer />
    </div>
  )
}
