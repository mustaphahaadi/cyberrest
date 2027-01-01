/** A plain bar chart: one series, labelled values, readable as text by screen readers. */
export function BarChart({ data, label, max }) {
  const top = Math.max(max || 0, ...data.map((d) => d.value), 1)
  const every = Math.ceil(data.length / 8)
  return (
    <figure>
      <figcaption className="sr-only">{label}: {data.map((d) => `${d.label} ${d.value}`).join(", ")}</figcaption>
      <div aria-hidden="true" className="flex h-44 items-end gap-1 border-b border-border">
        {data.map((d) => (
          <div key={d.key ?? d.label} title={`${d.label}: ${d.value}`} className="group flex h-full max-w-16 flex-1 flex-col items-center justify-end gap-1">
            {data.length <= 16 && d.value > 0 && <span className="text-[11px] tabular-nums text-muted-foreground">{d.value}</span>}
            <div className="w-full rounded-t-sm bg-primary/80 transition-colors group-hover:bg-primary" style={{ height: d.value ? `max(3px, ${(d.value / top) * 85}%)` : 0 }} />
          </div>
        ))}
      </div>
      <div aria-hidden="true" className="mt-1.5 flex gap-1">
        {data.map((d, i) => <span key={d.key ?? d.label} className="max-w-16 flex-1 overflow-visible whitespace-nowrap text-center text-[10px] text-muted-foreground">{i % every === 0 ? d.label : ""}</span>)}
      </div>
    </figure>
  )
}

export function BarList({ data }) {
  const top = Math.max(...data.map((d) => d.value), 1)
  return (
    <ul className="space-y-3">
      {data.map((d) => (
        <li key={d.label}>
          <div className="mb-1 flex justify-between text-sm"><span className="capitalize">{d.label}</span><span className="tabular-nums text-muted-foreground">{d.value}</span></div>
          <div className="h-1.5 rounded-full bg-muted"><div className="h-1.5 rounded-full bg-primary" style={{ width: `${(d.value / top) * 100}%` }} /></div>
        </li>
      ))}
    </ul>
  )
}
