import { useState } from "react"
import { Link } from "react-router-dom"
import { Calendar, Clock, Search, User } from "lucide-react"
import Footer from "../components/Footer"
import Navbar from "../components/Navbar"
import { Empty } from "../components/tool-kit"
import { Badge } from "../components/ui/badge"
import { Button } from "../components/ui/button"
import { Input } from "../components/ui/input"
import { BLOG_POSTS } from "../data/posts"

const POSTS = Object.entries(BLOG_POSTS).map(([slug, post]) => ({ slug, ...post })).sort((a, b) => b.date.localeCompare(a.date))
const CATEGORIES = ["All", ...new Set(POSTS.map((p) => p.category))]

export default function Blog() {
  const [query, setQuery] = useState("")
  const [category, setCategory] = useState("All")
  const q = query.trim().toLowerCase()
  const shown = POSTS.filter((p) => (category === "All" || p.category === category) && (!q || `${p.title} ${p.sections.map((s) => s.heading + " " + s.body).join(" ")}`.toLowerCase().includes(q)))
  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <main className="shell [--shell:72rem] space-y-8 py-16">
        <div className="space-y-3">
          <h1 className="font-display text-4xl font-bold">CyberRest Blog</h1>
          <p className="text-muted-foreground">Practical advice on staying secure.</p>
        </div>
        <div className="flex flex-col gap-4 md:flex-row">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input type="search" aria-label="Search articles" placeholder="Search articles" className="pl-9" value={query} onChange={(e) => setQuery(e.target.value)} />
          </div>
          <div className="flex flex-wrap gap-2">
            {CATEGORIES.map((c) => <Button key={c} size="sm" className="rounded-full" aria-pressed={c === category} variant={c === category ? "default" : "outline"} onClick={() => setCategory(c)}>{c}</Button>)}
          </div>
        </div>
        {shown.length === 0 && <Empty>No articles match.</Empty>}
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {shown.map((post) => (
            <Link key={post.slug} to={`/blog/${post.slug}`} className="flex flex-col rounded-md border border-border bg-card p-6 transition-colors hover:border-primary/50">
              <Badge variant="outline" className="mb-4 w-fit">{post.category}</Badge>
              <h2 className="mb-2 font-display text-lg font-semibold">{post.title}</h2>
              <p className="mb-4 line-clamp-3 flex-1 text-sm text-muted-foreground">{post.sections[0].body}</p>
              <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                <span className="flex items-center gap-1.5"><User className="h-3.5 w-3.5" />{post.author}</span>
                <span className="flex items-center gap-1.5"><Calendar className="h-3.5 w-3.5" />{new Date(`${post.date}T12:00:00`).toLocaleDateString()}</span>
                <span className="flex items-center gap-1.5"><Clock className="h-3.5 w-3.5" />{post.readTime} min</span>
              </div>
            </Link>
          ))}
        </div>
      </main>
      <Footer />
    </div>
  )
}
