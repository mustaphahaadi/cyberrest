import { useState, useMemo } from "react"
import { Search } from "lucide-react"
import { Input } from "../../components/ui/input"
import { Button } from "../../components/ui/button"
import ToolsGrid from "../../components/ToolsGrid"
import { SECURITY_TOOLS, TOOL_CATEGORIES } from "../../data/tools"

export default function ToolsPage() {
  const [query, setQuery] = useState("")
  const [category, setCategory] = useState("All")

  const filteredTools = useMemo(() => {
    const normalized = query.trim().toLowerCase()
    return SECURITY_TOOLS.filter((tool) => {
      const matchesCategory = category === "All" || tool.category === category
      const matchesQuery =
        !normalized ||
        tool.title.toLowerCase().includes(normalized) ||
        tool.description.toLowerCase().includes(normalized) ||
        tool.category.toLowerCase().includes(normalized)
      return matchesCategory && matchesQuery
    })
  }, [query, category])

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-3xl font-bold tracking-tight">Security Tools</h2>
        <p className="text-muted-foreground">
          Access all {SECURITY_TOOLS.length} security tools to protect your digital assets.
        </p>
      </div>

      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div className="relative max-w-sm w-full">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            type="search"
            placeholder="Search tools..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="pl-9"
          />
        </div>

        <div className="flex flex-wrap gap-2">
          {TOOL_CATEGORIES.map((cat) => (
            <Button
              key={cat}
              variant={category === cat ? "default" : "outline"}
              size="sm"
              onClick={() => setCategory(cat)}
            >
              {cat}
            </Button>
          ))}
        </div>
      </div>

      <ToolsGrid tools={filteredTools} heading={null} />
    </div>
  )
}
