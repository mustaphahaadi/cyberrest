import { createContext, useContext, useId, useState } from "react"
import { cn } from "../../lib/utils"

const TabsContext = createContext(null)

/** Uncontrolled with `defaultValue`, or controlled with `value` + `onValueChange`. */
export function Tabs({ defaultValue, value, onValueChange, children, className }) {
  const [inner, setInner] = useState(defaultValue)
  const id = useId()
  const active = value ?? inner
  const setActive = (next) => {
    setInner(next)
    onValueChange?.(next)
  }
  return (
    <TabsContext.Provider value={{ active, setActive, id }}>
      <div className={cn("space-y-4", className)}>{children}</div>
    </TabsContext.Provider>
  )
}

export function TabsList({ children, className, ...props }) {
  const onKeyDown = (e) => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key]
    if (!step) return
    const tabs = [...e.currentTarget.querySelectorAll('[role="tab"]')]
    const next = tabs[(tabs.indexOf(document.activeElement) + step + tabs.length) % tabs.length]
    e.preventDefault()
    next?.focus()
    next?.click()
  }
  return (
    <div role="tablist" onKeyDown={onKeyDown} className={cn("flex overflow-x-auto rounded-md border border-border bg-muted p-1 gap-1", className)} {...props}>
      {children}
    </div>
  )
}

export function TabsTrigger({ value, children, className, ...props }) {
  const { active, setActive, id } = useContext(TabsContext)
  const selected = active === value
  return (
    <button
      type="button"
      role="tab"
      id={`${id}-tab-${value}`}
      aria-selected={selected}
      aria-controls={selected ? `${id}-panel-${value}` : undefined}
      tabIndex={selected ? 0 : -1}
      onClick={() => setActive(value)}
      className={cn(
        "inline-flex items-center justify-center whitespace-nowrap rounded-sm px-3 py-1.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        selected ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground",
        className
      )}
      {...props}
    >
      {children}
    </button>
  )
}

export function TabsContent({ value, children, className, ...props }) {
  const { active, id } = useContext(TabsContext)
  if (active !== value) return null
  return (
    <div role="tabpanel" id={`${id}-panel-${value}`} aria-labelledby={`${id}-tab-${value}`} className={className} {...props}>
      {children}
    </div>
  )
}
