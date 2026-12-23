// Run: TZ=Asia/Kolkata node scripts/checks/visit-date.mjs
import assert from "node:assert/strict"
import { formatVisitDateInput, visitDateToIso } from "../../lib/visit-date.ts"

const type = (keys, start = "") => [...keys].reduce((v, k) => formatVisitDateInput(v + k, v), start)
assert.equal(type("01"), "01-")
assert.equal(type("0104"), "01-04-")
for (const keys of ["01042026", "01-04-2026", "1-4-2026", "1/4/2026"]) assert.equal(type(keys), "01-04-2026", keys)
assert.equal(formatVisitDateInput("1/4/2026", ""), "01-04-2026") // paste
assert.equal(formatVisitDateInput("01", "01-"), "01") // backspace over the dash
assert.equal(type("4", "01"), "01-4") // and carry on typing
assert.equal(formatVisitDateInput("0-04-2026", "01-04-2026"), "0-04-2026") // fix the day in place
assert.equal(formatVisitDateInput("05-04-2026", "0-04-2026"), "05-04-2026")

const uploaded = new Date("2026-12-23T20:00:00Z")
assert.equal(visitDateToIso("29-02-2028", uploaded), "2028-02-29")
for (const bad of ["01-", "01-04-20", "31-02-2026", "29-02-2026", "00-04-2026", "01-13-2026"]) assert.equal(visitDateToIso(bad, uploaded), null, bad)
for (const blank of ["", "  ", null, undefined]) assert.match(visitDateToIso(blank, uploaded), /^2026-12-2[34]$/)
if (process.env.TZ === "Asia/Kolkata") assert.equal(visitDateToIso("", uploaded), "2026-12-24")
console.log("visit-date ok")
