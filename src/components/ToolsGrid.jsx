import { useNavigate } from "react-router-dom"
import { Card, CardContent } from "./ui/card"
import { SECURITY_TOOLS } from "../data/tools"

export default function ToolsGrid({ tools = SECURITY_TOOLS, heading = "All Security Tools" }) {
  const navigate = useNavigate()

  return (
    <div>
      {heading && <h3 className="text-xl font-semibold mb-4">{heading}</h3>}
      {tools.length === 0 ? (
        <p className="text-sm text-muted-foreground py-8 text-center">
          No security tools match your filter.
        </p>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {tools.map((tool) => (
            <Card
              key={tool.id || tool.path}
              role="button"
              tabIndex={0}
              className="hover:bg-accent cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              onClick={() => navigate(tool.path)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault()
                  navigate(tool.path)
                }
              }}
            >
              <CardContent className="p-6 flex flex-col items-center text-center">
                <tool.icon className="h-8 w-8 mb-2 text-primary" />
                <h4 className="font-medium">{tool.title}</h4>
                <p className="text-xs text-muted-foreground mt-1">{tool.description}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}
