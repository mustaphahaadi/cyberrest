/**
 * Sends unexpected server errors to a Slack or Discord webhook chosen by the operator.
 * The same error is sent at most once every 10 minutes, and never with request data.
 */
export function createReporter(url, { now = Date.now, send = fetch } = {}) {
  const sent = new Map()
  return async (err, where) => {
    if (!url) return
    const line = `CyberRest error in ${where}: ${String(err?.message || err).slice(0, 300)}`
    for (const [key, ts] of sent) if (now() - ts > 600000) sent.delete(key)
    if (sent.has(line) || sent.size >= 50) return
    sent.set(line, now())
    try {
      await send(url, {
        method: "POST", headers: { "content-type": "application/json" }, signal: AbortSignal.timeout(5000),
        body: JSON.stringify({ text: line, content: line, allowed_mentions: { parse: [] } }),
      })
    } catch (failure) {
      console.error("Error alert could not be sent:", failure.message)
    }
  }
}
