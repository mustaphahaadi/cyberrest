import { cn } from "../lib/utils"

/** The CyberRest mark: a shield with a crescent moon cut out. Takes its colour from the text colour. */
export function LogoMark({ className }) {
  return (
    <svg viewBox="0 0 32 32" fill="currentColor" aria-hidden="true" className={cn("h-8 w-8 shrink-0 text-primary", className)}>
      <path fillRule="evenodd" d="M16 2 4 6.4v8.9c0 7.3 4.9 12.5 12 14.7 7.1-2.2 12-7.4 12-14.7V6.4L16 2ZM17.6 8.3a7.4 7.4 0 1 0 5.9 10.6 6.2 6.2 0 0 1-5.9-10.6Z" />
    </svg>
  )
}
