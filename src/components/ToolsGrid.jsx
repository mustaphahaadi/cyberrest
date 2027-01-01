import { useNavigate } from "react-router-dom"
import { ArrowUpRight } from "lucide-react"
import { Badge } from "./ui/badge"
import { SECURITY_TOOLS } from "../data/tools"

export default function ToolsGrid({ tools = SECURITY_TOOLS, heading = "All Security Tools" }) {
  const navigate = useNavigate()

  return (
    <div>
      {heading && (
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-display text-lg font-semibold text-foreground">{heading}</h3>
          <span className="text-xs font-mono text-muted-foreground tabular-nums">
            {tools.length} tools
          </span>
        </div>
      )}
      {tools.length === 0 ? (
        <div className="rounded-md border border-dashed border-border py-12 text-center text-sm text-muted-foreground">
          No security tools match your filter.
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {tools.map((tool) => (
            <button
              key={tool.id || tool.path}
              type="button"
              onClick={() => navigate(tool.path)}
              className="group rounded-md border border-border bg-card p-5 text-left transition-colors hover:border-primary/50 hover:bg-accent/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring flex flex-col justify-between gap-4"
            >
              <div className="flex items-start justify-between gap-2 w-full">
                <div className="flex h-9 w-9 items-center justify-center rounded-md border border-border bg-muted text-primary transition-colors group-hover:border-primary/40 group-hover:bg-primary/15">
                  <tool.icon className="h-4.5 w-4.5" />
                </div>
                <div className="flex items-center gap-1.5">
                  {tool.category && (
                    <Badge variant="outline" className="text-[10px] px-2 py-0">
                      {tool.category}
                    </Badge>
                  )}
                  <ArrowUpRight className="h-3.5 w-3.5 text-muted-foreground/60 transition-colors group-hover:text-primary" />
                </div>
              </div>
              <div>
                <h4 className="font-display font-semibold text-sm text-foreground">{tool.title}</h4>
                <p className="text-xs text-muted-foreground mt-1 leading-relaxed">{tool.description}</p>
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
