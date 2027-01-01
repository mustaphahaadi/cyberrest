import { useState } from "react"
import { Lock, Plus, Trash2 } from "lucide-react"
import { CopyButton, Empty, ToolHeader } from "@/components/tool-kit"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import VaultGate from "@/components/VaultGate"
import { recordRun } from "@/lib/api"
import { timeAgo } from "@/lib/format"
import { cn } from "@/lib/utils"

function Notes({ items, setItems, lock }) {
  const [draft, setDraft] = useState(null)
  const saved = draft && items.find((n) => n.id === draft.id)
  const dirty = draft && (draft.title !== (saved?.title ?? "") || draft.body !== (saved?.body ?? ""))
  const leave = () => !dirty || window.confirm("Discard your unsaved changes?")

  const save = (e) => {
    e.preventDefault()
    const note = { ...draft, title: draft.title.trim() || "Untitled", updated: Date.now() }
    if (!saved) recordRun("secure-notes", "Saved an encrypted note")
    setItems([note, ...items.filter((n) => n.id !== note.id)])
    setDraft(note)
  }
  return (
    <div className="grid gap-6 md:grid-cols-3">
      <Card className="self-start">
        <div className="flex items-center justify-between gap-2 border-b border-border p-3">
          <Button size="sm" className="gap-1.5" onClick={() => leave() && setDraft({ id: crypto.randomUUID(), title: "", body: "" })}><Plus className="h-3.5 w-3.5" /> New note</Button>
          <Button size="sm" variant="outline" className="gap-1.5" onClick={() => leave() && lock()}><Lock className="h-3.5 w-3.5" /> Lock</Button>
        </div>
        {items.length === 0 ? <Empty>No notes yet.</Empty> : (
          <ul className="max-h-[28rem] overflow-y-auto p-2">
            {items.map((note) => (
              <li key={note.id}>
                <button type="button" onClick={() => leave() && setDraft(note)} className={cn("w-full rounded-sm px-3 py-2 text-left hover:bg-accent", draft?.id === note.id && "bg-accent")}>
                  <span className="block truncate text-sm font-medium">{note.title}</span>
                  <span className="text-xs text-muted-foreground">{timeAgo(note.updated)}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </Card>
      <Card className="md:col-span-2">
        {draft ? (
          <CardContent className="p-6">
            <form onSubmit={save} className="space-y-4">
              <Input aria-label="Title" placeholder="Title" value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} />
              <Textarea aria-label="Note" placeholder="Write something private" rows={12} maxLength={20000} value={draft.body} onChange={(e) => setDraft({ ...draft, body: e.target.value })} />
              <div className="flex flex-wrap items-center gap-2">
                <Button type="submit" disabled={!dirty}>Save</Button>
                <CopyButton text={draft.body} />
                {saved && (
                  <Button type="button" variant="ghost" className="ml-auto gap-1.5" onClick={() => {
                    if (!window.confirm(`Delete "${saved.title}"? This cannot be undone.`)) return
                    setItems(items.filter((n) => n.id !== saved.id))
                    setDraft(null)
                  }}><Trash2 className="h-4 w-4" /> Delete</Button>
                )}
              </div>
            </form>
          </CardContent>
        ) : <Empty>Pick a note, or start a new one.</Empty>}
      </Card>
    </div>
  )
}

export default function SecureNotes() {
  return (
    <div className="space-y-6">
      <ToolHeader title="Secure Notes" privacy="Notes are encrypted on this device with AES-256. The server stores only the encrypted copy and cannot read it.">
        Keep recovery codes, licence keys and other private text.
      </ToolHeader>
      <VaultGate name="vault-notes" noun="notes">{(vault) => <Notes {...vault} />}</VaultGate>
    </div>
  )
}
