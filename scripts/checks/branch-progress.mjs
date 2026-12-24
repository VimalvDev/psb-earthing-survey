// Run: TZ=Asia/Kolkata node scripts/checks/branch-progress.mjs
import assert from "node:assert/strict"
import { buildProgress, distinctPurchaseOrders, inView } from "../../features/dashboard/progress.ts"

const now = new Date(2026, 11, 23, 16, 0)
const branches = ["a", "b", "c"].map((id) => ({ id, bic: id }))
const surveys = [
  { branch_id: "a", survey_id: "1", created_at: new Date(2026, 11, 23, 0, 0).toISOString() }, // first minute of today
  { branch_id: "b", survey_id: "2", created_at: new Date(2026, 11, 22, 23, 59).toISOString() }, // last minute of yesterday
]
const rows = buildProgress(branches, surveys, now)
const ids = (view) => rows.filter((r) => inView(r, view)).map((r) => r.id).join("")

assert.equal(ids("all"), "abc")
assert.equal(ids("done"), "ab")
assert.equal(ids("pending"), "c")
assert.equal(ids("today"), "a")
const pos = [{ po_no: "P2" }, { po_no: "P1" }, { po_no: null }, { po_no: "P2" }]
assert.deepEqual(distinctPurchaseOrders(pos).map((p) => p.po_no), ["P2", "P1"])
console.log("branch-progress ok")
