import assert from "node:assert/strict"
import { test } from "node:test"
import { createReporter } from "../server/alerts.js"

test("error alerts are sent once per problem and repeat after a while", async () => {
  let t = 0
  const sent = []
  const report = createReporter("https://hooks.example.com", { now: () => t, send: async (_, o) => sent.push(JSON.parse(o.body).text) })
  await report(new Error("boom"), "GET /x")
  await report(new Error("boom"), "GET /x")
  await report(new Error("other"), "GET /x")
  assert.deepEqual(sent, ["CyberRest error in GET /x: boom", "CyberRest error in GET /x: other"])
  t = 700000
  await report(new Error("boom"), "GET /x")
  assert.equal(sent.length, 3)
  await createReporter("", { send: () => assert.fail("no address set") })(new Error("x"), "y")
})
