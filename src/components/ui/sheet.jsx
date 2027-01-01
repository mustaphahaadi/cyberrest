import * as DialogPrimitive from "@radix-ui/react-dialog"
import { cn } from "@/lib/utils"

export const Sheet = DialogPrimitive.Root

/** A panel that slides over the page. Escape, the backdrop and choosing a link all close it. */
export function SheetContent({ side = "right", title, className, children, ...props }) {
  return (
    <DialogPrimitive.Portal>
      <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-black/60" />
      <DialogPrimitive.Content
        aria-describedby={undefined}
        className={cn("fixed inset-y-0 z-50 h-full w-72 max-w-[85vw] bg-background shadow-lg focus:outline-none", side === "left" ? "left-0 border-r border-border" : "right-0 border-l border-border", className)}
        {...props}
      >
        <DialogPrimitive.Title className="sr-only">{title}</DialogPrimitive.Title>
        {children}
      </DialogPrimitive.Content>
    </DialogPrimitive.Portal>
  )
}
