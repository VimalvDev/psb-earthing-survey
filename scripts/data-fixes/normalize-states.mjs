// One-time fix: one spelling per state in surveys and branches ("UP" → "UTTAR PRADESH",
// "NONE" → the state from the address). Dry run by default; prints every change.
//   node --env-file=.env.local scripts/data-fixes/normalize-states.mjs           (dry run)
//   node --env-file=.env.local scripts/data-fixes/normalize-states.mjs --apply   (writes, after saving a backup)
import { writeFileSync } from "node:fs"
import { createClient } from "@supabase/supabase-js"
import { normalizeState } from "../../features/summary/states.ts"

// Rows the address alone cannot settle, checked by hand (24 Dec 2026)
const BY_HAND = {
  // "Eluru, AP 534002 ... Telangana": Eluru and PIN 534xxx are in Andhra Pradesh; "Telangana" is a typo
  E1720: "ANDHRA PRADESH",
  // "Baniatangi, Khordha": Khordha is a district of Odisha
  SPSBV124702: "ODISHA",
}

const apply = process.argv.includes("--apply")
const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY)

async function all(table, cols) {
  const out = []
  for (let from = 0; ; from += 1000) {
    const { data, error } = await db.from(table).select(cols).order("id").range(from, from + 999)
    if (error) throw error
    out.push(...data)
    if (data.length < 1000) return out
  }
}

const changes = []
const unresolved = []
for (const table of ["branches", "surveys"]) {
  for (const row of await all(table, "id, bic, state, address")) {
    const want = BY_HAND[row.bic] ?? normalizeState(row.state, row.address)
    if (!want) unresolved.push({ table, bic: row.bic, state: row.state, address: row.address })
    else if (want !== row.state) changes.push({ table, id: row.id, bic: row.bic, from: row.state, to: want })
  }
}

console.table(changes.map(({ table, bic, from, to }) => ({ table, bic, from, to })))
if (unresolved.length) console.log("Not changed, state unknown:", unresolved)
console.log(`${changes.length} rows to change`)

if (apply && changes.length) {
  const file = `scripts/data-fixes/normalize-states-backup-${Date.now()}.json`
  writeFileSync(file, JSON.stringify(changes, null, 1))
  console.log("Backup of old values:", file)
  for (const c of changes) {
    const { error } = await db.from(c.table).update({ state: c.to }).eq("id", c.id).eq("state", c.from)
    if (error) throw error
  }
  console.log("Applied")
}
