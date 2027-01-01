import http from "node:http"
import { createApp } from "../server/app.js"

const open = []
export const closeAll = () => open.forEach(({ server, app }) => { server.close(); server.closeAllConnections(); app.close() })

export async function setup(env = {}, options = {}) {
  const clock = { t: Date.parse("2026-06-01T12:00:00Z") }
  const logs = []
  const errors = []
  const app = await createApp({ dbFile: ":memory:", env, now: () => clock.t, log: (...a) => logs.push(a.join(" ")), onError: (err, where) => errors.push(where), ...options })
  const server = http.createServer((req, res) => app.handler(req, res, () => res.writeHead(404).end()))
  await new Promise((r) => server.listen(0, "127.0.0.1", r))
  open.push({ server, app })
  const base = `http://127.0.0.1:${server.address().port}`
  const client = () => {
    let cookie = ""
    return async (method, path, body, headers = {}) => {
      const res = await fetch(base + "/api" + path, {
        method, headers: { cookie, ...(body !== undefined && { "content-type": "application/json" }), ...headers },
        body: body === undefined ? undefined : typeof body === "string" ? body : JSON.stringify(body),
      })
      const set = res.headers.get("set-cookie")
      if (set) cookie = set.split(";")[0]
      return { status: res.status, data: await res.json(), set }
    }
  }
  return { app, base, client, clock, logs, errors }
}

export const join = (call, name, extra = {}) => call("POST", "/auth/register", { name, email: `${name}@x.io`, password: "correct horse", ...extra })
export async function invited(admin, call, name, role = "viewer") {
  const { data } = await admin("POST", "/admin/invites", { email: `${name}@x.io`, role })
  return join(call, name, { invite: new URL(data.link).searchParams.get("invite") })
}
