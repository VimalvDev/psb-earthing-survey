// Dashboard numbers. Server only: the API route feeds it rows read with the service role.
// readAll is the exception: browser pages use it too.
// No "@/" imports so `node scripts/checks/dashboard-stats.mjs` can load it directly.
import type { SupabaseClient } from "@supabase/supabase-js"
import { normalizeState } from "../summary/states.ts"

export type DashboardType = "amc" | "installation"

export interface Branch {
  id: string
  bic: string
  branch_name: string | null
  state: string | null
  district: string | null
  address: string | null
  zone: string | null
  /** Serial number in the uploaded branch list; null for branches added after it */
  sn: number | null
  po_no: string | null
  po_date: string | null
}

export interface Report {
  id: string
  survey_id: string
  branch_id: string | null
  financial_year: string | null
  created_at: string
}

export type ListKind = "pending" | "state"
/** code: branch code A to Z. newest: latest report first, or for pending branches the most recently added */
export type ListSort = "code" | "newest"

export interface StateRow {
  key: string
  label: string
  total: number
  done: number
  pending: number
}

export interface DashboardStats {
  total: number
  done: number
  pending: number
  today: number
  /** Monday to Sunday of the current week, on the India clock */
  days: { date: string; count: number }[]
  deadline: string
  daysLeft: number
  states: StateRow[]
  purchaseOrders: { po_no: string; po_date: string | null }[]
}

export interface ListRow {
  id: string
  code: string
  name: string | null
  district: string | null
  address: string | null
  zone: string | null
  state: string
  po_no: string | null
  po_date: string | null
  status: "pending" | "done"
  survey_id: string | null
  created_at: string | null
}

// ── Dates, all on the India clock ──────────────────────────────────────────

const IST_MS = 330 * 60_000
const DAY_MS = 86_400_000

/** YYYY-MM-DD of that instant in Asia/Kolkata. */
export function istDate(at: Date | string): string {
  return new Date(new Date(at).getTime() + IST_MS).toISOString().slice(0, 10)
}

const dayNum = (ymd: string) => Date.parse(`${ymd}T00:00:00Z`) / DAY_MS
const fromDayNum = (n: number) => new Date(n * DAY_MS).toISOString().slice(0, 10)

/** Monday of the week that day falls in. */
export function weekStart(ymd: string): string {
  const n = dayNum(ymd)
  return fromDayNum(n - ((new Date(n * DAY_MS).getUTCDay() + 6) % 7))
}

/** "2026-27" for any day from 1 Apr 2026 to 31 Mar 2027. */
export function financialYearOf(ymd: string): string {
  const [y, m] = ymd.split("-").map(Number)
  const start = m >= 4 ? y : y - 1
  return `${start}-${String((start + 1) % 100).padStart(2, "0")}`
}

/** DASHBOARD_DEADLINE when it is a valid date, else 31 March at the end of that financial year. */
export function deadlineFor(year: string, configured = process.env.DASHBOARD_DEADLINE): string {
  if (configured && /^\d{4}-\d{2}-\d{2}$/.test(configured) && !isNaN(Date.parse(configured))) return configured
  return `${Number(year.slice(0, 4)) + 1}-03-31`
}

// ── States ─────────────────────────────────────────────────────────────────

/** One key per state whatever its case or spacing; "" when it is blank. */
/** One key per state, so "UP" and "Uttar Pradesh" count together; a blank state comes from the address. */
export const stateKey = (state: string | null, address?: string | null) =>
  normalizeState(state, address) ?? (state ?? "").trim().replace(/\s+/g, " ").toUpperCase()

export function stateLabel(key: string): string {
  if (key === "") return "State missing"
  if (key === "NONE") return "State not set"
  return key.toLowerCase().replace(/(^|[\s(-])\S/g, (c) => c.toUpperCase())
}

/** The newest report of each listed branch; reports on branches outside the list are ignored. */
function latestByBranch(branches: Branch[], reports: Report[]) {
  const ids = new Set(branches.map((b) => b.id))
  const latest = new Map<string, Report>()
  for (const r of reports) {
    if (!r.branch_id || !ids.has(r.branch_id)) continue
    const seen = latest.get(r.branch_id)
    if (!seen || r.created_at > seen.created_at) latest.set(r.branch_id, r)
  }
  return latest
}

// ── The numbers ────────────────────────────────────────────────────────────

/**
 * branches: the whole list for one report type. reports: that type and financial year.
 * Done counts branches, not reports.
 */
export function computeDashboard(
  branches: Branch[],
  reports: Report[],
  opts: { now: Date; deadline: string }
): DashboardStats {
  const latest = latestByBranch(branches, reports)
  const today = istDate(opts.now)

  const states = new Map<string, StateRow>()
  for (const b of branches) {
    const key = stateKey(b.state, b.address)
    const row = states.get(key) ?? { key, label: stateLabel(key), total: 0, done: 0, pending: 0 }
    states.set(key, row)
    row.total++
    if (latest.has(b.id)) row.done++
    else row.pending++
  }

  const total = branches.length
  const done = latest.size
  const pending = total - done

  const monday = dayNum(weekStart(today))
  const days = Array.from({ length: 7 }, (_, i) => ({ date: fromDayNum(monday + i), count: 0 }))
  const dayIndex = new Map(days.map((d, i) => [d.date, i]))
  for (const r of reports) {
    const i = dayIndex.get(istDate(r.created_at))
    if (i !== undefined) days[i].count++
  }

  const purchaseOrders = new Map<string, string | null>()
  for (const b of [...branches].sort((a, z) => (z.po_date ?? "").localeCompare(a.po_date ?? ""))) {
    if (b.po_no && !purchaseOrders.has(b.po_no)) purchaseOrders.set(b.po_no, b.po_date)
  }

  return {
    total,
    done,
    pending,
    today: reports.filter((r) => istDate(r.created_at) === today).length,
    days,
    deadline: opts.deadline,
    daysLeft: dayNum(opts.deadline) - dayNum(today),
    states: [...states.values()].sort((a, z) => z.pending - a.pending || z.total - a.total || a.label.localeCompare(z.label)),
    purchaseOrders: [...purchaseOrders].map(([po_no, po_date]) => ({ po_no, po_date })),
  }
}

// shortcut: branches have no created date, so "newest added" uses the list serial number
// (no sn = added after the list, so first); switch to a created_at column if one is added
const addedOrder = (b: Branch) => (b.sn === null ? Infinity : b.sn)

/** The branches behind a dashboard link, filtered by search text and sorted (default: pending first, by code). */
export function listRows(
  branches: Branch[],
  reports: Report[],
  kind: ListKind,
  opts: { state?: string; q?: string; sort?: ListSort } = {}
): ListRow[] {
  const latest = latestByBranch(branches, reports)
  const inState = (b: Branch) => opts.state === undefined || stateKey(b.state, b.address) === opts.state
  const picked = branches.filter((b) => inState(b) && (kind === "state" || !latest.has(b.id)))
  const byCode = (a: Branch, z: Branch) => a.bic.localeCompare(z.bic, "en", { numeric: true })
  picked.sort(opts.sort === "newest" ? (a, z) => addedOrder(z) - addedOrder(a) || byCode(a, z) : byCode)

  const rows = picked.map((b): ListRow => {
    const r = latest.get(b.id)
    return {
      id: b.id,
      code: b.bic,
      name: b.branch_name,
      district: b.district,
      address: b.address,
      zone: b.zone,
      state: stateLabel(stateKey(b.state, b.address)),
      po_no: b.po_no,
      po_date: b.po_date,
      status: r ? "done" : "pending",
      survey_id: r?.survey_id ?? null,
      created_at: r?.created_at ?? null,
    }
  })
  if (kind === "state" && opts.sort === "newest") rows.sort((a, z) => (z.created_at ?? "").localeCompare(a.created_at ?? ""))
  else if (kind === "state") rows.sort((a, z) => Number(a.status === "done") - Number(z.status === "done"))

  const term = opts.q?.trim().toLowerCase()
  if (!term) return rows
  return rows.filter((r) => [r.code, r.name, r.address, r.district, r.zone, r.state, r.po_no].some((v) => v?.toLowerCase().includes(term)))
}

// ── Reading the rows ───────────────────────────────────────────────────────

const PAGE_ROWS = 1000

/** A filtered, ordered query; head = true asks only for the row count. */
type PagedQuery = (head: boolean) => {
  range(from: number, to: number): PromiseLike<{ data: unknown; error: unknown }>
} & PromiseLike<{ count: number | null; error: unknown }>

/**
 * Every row of a query, past Supabase's 1000-row cap. The first page and a row count start
 * together, then the other pages run in parallel. Also used by browser pages (no server-only code).
 */
export async function readAll<T>(query: PagedQuery): Promise<T[]> {
  const read = (from: number) => Promise.resolve(query(false).range(from, from + PAGE_ROWS - 1))
  const first = read(0)
  first.catch(() => {}) // its error is thrown below; this only avoids an unhandled rejection while the count runs
  const { count, error } = await query(true)
  if (error) throw error
  const pages = [first]
  for (let from = PAGE_ROWS; from < (count ?? 0); from += PAGE_ROWS) pages.push(read(from))
  const rows: T[] = []
  for (const page of await Promise.all(pages)) {
    if (page.error) throw page.error
    rows.push(...((page.data ?? []) as T[]))
  }
  // Rows added after the count: keep reading while pages come back full
  for (let from = pages.length * PAGE_ROWS; rows.length === from; from += PAGE_ROWS) {
    const page = await read(from)
    if (page.error) throw page.error
    rows.push(...((page.data ?? []) as T[]))
  }
  return rows
}

// shortcut: reads every row of the type (~2.3k today) and counts in memory; move to a SQL function past ~50k rows
/** The branch list of that type and every report of that type, all years. */
export async function readScope(db: SupabaseClient, type: DashboardType) {
  const [branches, reports] = await Promise.all([
    readAll<Branch>((head) =>
      db
        .from("branches")
        .select("id, bic, branch_name, state, district, address, zone, sn, po_no, po_date", { count: "exact", head })
        .eq("report_type", type)
        .order("id")
    ),
    readAll<Report>((head) =>
      db
        .from("surveys")
        .select("id, survey_id, branch_id, financial_year, created_at", { count: "exact", head })
        .eq("report_type", type)
        .order("id")
    ),
  ])
  return { branches, reports }
}

/** Years the user may open, newest first: those with reports plus the current one, within allowed_years. */
export function accessibleYears(reportYears: (string | null)[], allowed: string[], now: Date): string[] {
  const all = new Set([financialYearOf(istDate(now)), ...allowed, ...reportYears])
  return [...all]
    .filter((y): y is string => !!y && /^\d{4}-\d{2}$/.test(y) && (allowed.length === 0 || allowed.includes(y)))
    .sort((a, b) => b.localeCompare(a))
}
