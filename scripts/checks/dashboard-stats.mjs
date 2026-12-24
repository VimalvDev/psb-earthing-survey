// Run: node scripts/checks/dashboard-stats.mjs
import assert from "node:assert/strict"
import {
  accessibleYears,
  computeDashboard,
  deadlineFor,
  financialYearOf,
  istDate,
  listRows,
  stateLabel,
  stateKey,
  weekStart,
} from "../../features/dashboard/stats.ts"

const branch = (id, state = "PUNJAB", sn = null) => ({ id, bic: id.toUpperCase(), branch_name: `Branch ${id}`, state, district: "D", address: null, zone: null, sn, po_no: null, po_date: null })
const report = (id, branch_id, created_at) => ({ id, survey_id: `S-${id}`, branch_id, financial_year: "2026-27", created_at })
const now = new Date("2026-12-24T12:00:00+05:30") // a Thursday
const run = (branches, reports, deadline = "2027-03-31") => computeDashboard(branches, reports, { now, deadline })

// Two reports on one branch count once; a report on a branch outside the list counts for nothing
{
  const s = run(
    [branch("a"), branch("b"), branch("c")],
    [
      report("1", "a", "2026-12-01T10:00:00Z"),
      report("2", "a", "2026-12-05T10:00:00Z"),
      report("3", "b", "2026-12-06T10:00:00Z"),
      report("4", "zz", "2026-12-06T10:00:00Z"),
    ]
  )
  assert.deepEqual([s.total, s.done, s.pending], [3, 2, 1])
  assert.equal(listRows([branch("a")], [report("1", "a", "2026-12-01T10:00:00Z"), report("2", "a", "2026-12-05T10:00:00Z")], "state")[0].survey_id, "S-2")
}

// 31 March / 1 April boundary, on the India clock
assert.equal(financialYearOf("2027-03-31"), "2026-27")
assert.equal(financialYearOf("2027-04-01"), "2027-28")
assert.equal(financialYearOf(istDate("2027-03-31T18:29:59Z")), "2026-27") // 23:59:59 IST, 31 Mar
assert.equal(financialYearOf(istDate("2027-03-31T18:30:00Z")), "2027-28") // 00:00 IST, 1 Apr
assert.equal(deadlineFor("2026-27", ""), "2027-03-31")
assert.equal(deadlineFor("2026-27", "2027-02-15"), "2027-02-15")
assert.equal(deadlineFor("2026-27", "soon"), "2027-03-31")

// "Today" near midnight in India: 18:29 UTC is 23:59 IST the same day, 18:30 UTC is the next day
{
  const s = run([branch("a"), branch("b"), branch("c")], [
    report("1", "a", "2026-12-23T18:29:00Z"), // 23:59 IST on the 23rd
    report("2", "b", "2026-12-23T18:30:00Z"), // 00:00 IST on the 24th
    report("3", "c", "2026-12-24T18:29:00Z"), // 23:59 IST on the 24th
  ])
  assert.equal(s.today, 2)
}

// Days run Monday to Sunday of the current week, split at midnight in India
{
  assert.equal(weekStart("2026-12-24"), "2026-12-21")
  assert.equal(weekStart("2026-12-21"), "2026-12-21")
  assert.equal(weekStart("2026-12-20"), "2026-12-14")
  const s = run([branch("a")], [
    report("1", "a", "2026-12-20T18:29:00Z"), // Sunday 23:59 IST, last week
    report("2", "a", "2026-12-20T18:30:00Z"), // Monday 00:00 IST
    report("3", "a", "2026-12-23T19:00:00Z"), // Thursday 00:30 IST
    report("4", "a", "2026-12-24T10:00:00Z"), // Thursday
  ])
  assert.deepEqual(s.days.map((d) => d.date), ["2026-12-21", "2026-12-22", "2026-12-23", "2026-12-24", "2026-12-25", "2026-12-26", "2026-12-27"])
  assert.deepEqual(s.days.map((d) => d.count), [1, 0, 0, 2, 0, 0, 0])
  assert.equal(s.daysLeft, 97) // 24 Dec → 31 Mar
  assert.equal(run([branch("a")], [], "2026-12-01").daysLeft, -23)
}

// Zero branches
{
  const s = run([], [])
  assert.deepEqual([s.total, s.done, s.pending, s.states.length], [0, 0, 0, 0])
}

// State rows add up to the totals; case and blanks merge; NONE and blank get names
{
  const branches = [branch("a", "RAJASTHAN"), branch("b", "Rajasthan "), branch("c", null), branch("d", "NONE"), branch("e", "JAMMU & KASHMIR")]
  const s = run(branches, [report("1", "a", "2026-12-01T05:00:00Z")])
  const sum = (k) => s.states.reduce((a, r) => a + r[k], 0)
  assert.deepEqual([sum("total"), sum("done"), sum("pending")], [s.total, s.done, s.pending])
  assert.deepEqual(s.states.map((r) => r.label), ["Rajasthan", "Jammu & Kashmir", "State missing", "State not set"])
  assert.equal(stateLabel(stateKey("uttar  pradesh")), "Uttar Pradesh")
}

// Lists: pending in one state, a state with pending first, search
{
  const branches = [branch("a", "PUNJAB"), branch("b", "PUNJAB"), branch("c", "DELHI")]
  const reports = [report("1", "a", "2026-12-02T05:00:00Z"), report("2", "c", "2026-11-30T05:00:00Z")]
  assert.deepEqual(listRows(branches, reports, "pending", { state: "PUNJAB" }).map((r) => r.code), ["B"])
  assert.deepEqual(listRows(branches, reports, "state", { state: "PUNJAB" }).map((r) => r.status), ["pending", "done"])
  assert.deepEqual(listRows(branches, reports, "state", { q: "delhi" }).map((r) => r.code), ["C"])
}

// Sorting: code A to Z (numeric), newest added (no serial number first, then highest), newest report
{
  const branches = [branch("b10", "PUNJAB", 2), branch("b9", "PUNJAB", 5), branch("x1", "PUNJAB", null)]
  assert.deepEqual(listRows(branches, [], "pending", { sort: "code" }).map((r) => r.code), ["B9", "B10", "X1"])
  assert.deepEqual(listRows(branches, [], "pending", { sort: "newest" }).map((r) => r.code), ["X1", "B9", "B10"])
  const reports = [report("1", "b10", "2026-12-01T05:00:00Z"), report("2", "b9", "2026-12-03T05:00:00Z")]
  assert.deepEqual(listRows(branches, reports, "state", { sort: "newest" }).filter((r) => r.survey_id).map((r) => r.code), ["B9", "B10"])
}

// Years: the current one is always there, others only when allowed
assert.deepEqual(accessibleYears(["2025-26", null, "NONE"], [], now), ["2026-27", "2025-26"])
assert.deepEqual(accessibleYears(["2025-26"], ["2025-26"], now), ["2025-26"])

console.log("dashboard-stats ok")
