import { useCallback, useEffect, useRef, useState } from "react"

export class ApiError extends Error {
  constructor(message, status, data) {
    super(message)
    this.status = status
    this.data = data
  }
}

/** Fired on 401 (signed out) and when the server says two-factor setup is required. */
export const authEvents = new EventTarget()

export async function api(path, { method = "GET", body } = {}) {
  let res
  try {
    res = await fetch(`/api${path}`, {
      method,
      headers: body === undefined ? undefined : { "content-type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
  } catch {
    throw new ApiError("The server could not be reached. Check your connection and try again.", 0)
  }
  const data = await res.json().catch(() => null)
  if (!res.ok || data === null) {
    if (res.status === 401 && !path.startsWith("/auth/")) authEvents.dispatchEvent(new Event("signed-out"))
    if (data?.mustEnrollMfa) authEvents.dispatchEvent(new Event("must-enroll"))
    throw new ApiError(data?.error || `Request failed (${res.status})`, res.status, data)
  }
  return data
}

export const post = (path, body = {}) => api(path, { method: "POST", body })
export const patch = (path, body) => api(path, { method: "PATCH", body })
export const del = (path) => api(path, { method: "DELETE" })

/** Loads `path` and exposes { data, error, loading, reload }. Pass null to skip. */
export function useApi(path) {
  const [state, setState] = useState({ path: null, data: null, error: "" })
  const latest = useRef(0)
  const load = useCallback(async () => {
    if (!path) return
    const ticket = ++latest.current
    try {
      const data = await api(path)
      if (ticket === latest.current) setState({ path, data, error: "" })
    } catch (err) {
      if (ticket === latest.current) setState((prev) => ({ path, data: prev.path === path ? prev.data : null, error: err.message }))
    }
  }, [path])
  useEffect(() => {
    load()
    const ticket = latest
    return () => {
      ticket.current++ // drops any answer still on its way
    }
  }, [load])
  return { data: state.data, error: state.error, loading: Boolean(path) && state.path !== path, reload: load }
}

/** A small JSON value saved to the user's account. `value` is null until it has loaded. */
export function usePref(key, initial) {
  const { data, error } = useApi(`/prefs/${key}`)
  const [local, setLocal] = useState(null)
  const [saveError, setSaveError] = useState("")
  const queue = useRef(Promise.resolve())
  const value = local ?? (data ? (data.value ?? initial) : null)
  const save = useCallback((next) => {
    setLocal(next)
    // Queued so quick successive edits are written in order.
    queue.current = queue.current
      .then(() => api(`/prefs/${key}`, { method: "PUT", body: { value: next } }))
      .then(() => setSaveError(""), (err) => setSaveError(`Not saved: ${err.message}`))
  }, [key])
  return [value, save, error || saveError]
}

/** Records a tool run. Summaries must never contain the user's passwords, notes or file contents. */
export function recordRun(tool, summary, { severity = "info", score } = {}) {
  return post("/events", { tool, severity, summary: summary.slice(0, 300), score }).catch(() => {})
}
