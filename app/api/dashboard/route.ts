import { NextRequest, NextResponse } from "next/server"
import { requireUser } from "@/lib/server/require-user"
import { createAdminClient } from "@/lib/supabase/admin"
import {
  accessibleYears,
  computeDashboard,
  deadlineFor,
  financialYearOf,
  istDate,
  DashboardType,
  listRows,
  ListSort,
  readScope,
} from "@/features/dashboard/stats"

export const dynamic = "force-dynamic"

const LIST_KINDS = ["pending", "reports"] as const
// The columns the Records page cards read
const RECORD_COLUMNS =
  "id, survey_id, bic, branch_name, state, district, zone, visit_date, financial_year, surveyor_emp_id, surveyor_name, surveyor_email, overall_status, site_photo, created_at"
const PAGE = 50

// GET /api/dashboard?type=amc&year=2026-27            → the dashboard numbers
// GET /api/dashboard?type=amc&year=2026-27&part=summary → only the Progress card's numbers, from row counts (fast)
// GET /api/dashboard?type=amc&year=2026-27&list=pending  → pending branches (&state, &q, &sort, &offset, &limit)
// GET /api/dashboard?type=amc&year=2026-27&list=reports  → done reports of one state, as Records cards (same params)
export async function GET(req: NextRequest) {
  const { caller, error } = await requireUser()
  if (error) return error
  if (!caller.engineer && !caller.isAdmin) return NextResponse.json({ error: "Forbidden" }, { status: 403 })

  const params = req.nextUrl.searchParams
  const type: DashboardType = params.get("type") === "installation" ? "installation" : "amc"
  const role = caller.isAdmin ? "admin" : caller.engineer?.role
  const allowed = caller.engineer?.allowed_years ?? []

  try {
    if (params.get("part") === "summary") return await summary(type, params.get("year"), allowed, role)

    // Service role, so every year rule is enforced here rather than by RLS
    const { branches, reports: allReports } = await readScope(createAdminClient(), type)
    const now = new Date()
    const years = accessibleYears(allReports.map((r) => r.financial_year), allowed, now)
    if (years.length === 0) return NextResponse.json({ noAccess: true, years })

    const requested = params.get("year")
    const current = financialYearOf(istDate(now))
    const year = [requested, current].find((y) => y && years.includes(y)) ?? years[0]
    if (requested && requested !== year && params.has("list")) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }
    const reports = allReports.filter((r) => r.financial_year === year)

    const list = params.get("list")
    if (list) {
      if (!(LIST_KINDS as readonly string[]).includes(list)) return NextResponse.json({ error: "Unknown list" }, { status: 400 })
      const state = params.get("state") ?? undefined
      const q = params.get("q") ?? ""
      const sort: ListSort = params.get("sort") === "newest" ? "newest" : "code"
      const offset = Math.max(0, Number(params.get("offset")) || 0)
      const limit = Math.min(PAGE, Math.max(1, Number(params.get("limit")) || PAGE))
      const page = <T,>(rows: T[], total: number) =>
        NextResponse.json({ rows, total, next: offset + limit < total ? offset + limit : null })

      if (list === "pending") {
        const rows = listRows(branches, reports, "pending", { state, q, sort })
        return page(rows.slice(offset, offset + limit), rows.length)
      }

      const done = listRows(branches, reports, "state", { state, q, sort }).filter((r) => r.survey_id)
      const slice = done.slice(offset, offset + limit)
      const { data, error: readError } = slice.length
        ? await createAdminClient().from("surveys").select(RECORD_COLUMNS).in("survey_id", slice.map((r) => r.survey_id!))
        : { data: [], error: null }
      if (readError) throw readError
      const bySurveyId = new Map((data ?? []).map((r) => [r.survey_id, r]))
      // Branch code and state come from the linked branch, as everywhere on the dashboard
      const rows = slice.flatMap((r) => {
        const record = bySurveyId.get(r.survey_id!)
        return record ? [{ ...record, bic: r.code, state: r.state }] : []
      })
      return page(rows, done.length)
    }

    const stats = computeDashboard(branches, reports, { now, deadline: deadlineFor(year) })
    // canAddBranches matches the check in POST /api/branches
    return NextResponse.json({
      type, year, years,
      canSubmit: role !== "visitor",
      canAddBranches: role === "admin" || role === "manager",
      ...stats,
    })
  } catch (e) {
    console.error("dashboard", e)
    return NextResponse.json({ error: "Could not load the dashboard" }, { status: 500 })
  }
}

/**
 * The Progress card's numbers from four row counts (~0.4s instead of reading every row), so the
 * dashboard can show them while the full read is still running. Same year rule as the full read,
 * except a year with no reports yet is still accepted.
 * shortcut: "done" counts the year's reports that have a branch; it equals the full count while
 * there is one report per branch and year (unique index) and reports only point at listed
 * branches (checked 24 Dec 2026). If those ever differ, the full read corrects it a moment later.
 */
async function summary(type: DashboardType, requested: string | null, allowed: string[], role: string | null | undefined) {
  const now = new Date()
  const today = istDate(now)
  const usable = (y: string | null | undefined): y is string =>
    !!y && /^\d{4}-\d{2}$/.test(y) && (allowed.length === 0 || allowed.includes(y))
  // As the full read: the requested year, else this year, else the newest allowed one
  const year = [requested, financialYearOf(today), ...[...allowed].sort().reverse()].find(usable)
  if (!year) return NextResponse.json({ noAccess: true, years: [] })

  const db = createAdminClient()
  const dayStart = new Date(`${today}T00:00:00+05:30`)
  const dayEnd = new Date(dayStart.getTime() + 86_400_000)
  const reports = () =>
    db.from("surveys").select("id", { count: "exact", head: true }).eq("report_type", type).eq("financial_year", year)
  const [branches, done, uploaded] = await Promise.all([
    db.from("branches").select("id", { count: "exact", head: true }).eq("report_type", type),
    reports().not("branch_id", "is", null),
    reports().gte("created_at", dayStart.toISOString()).lt("created_at", dayEnd.toISOString()),
  ])
  const failed = branches.error ?? done.error ?? uploaded.error
  if (failed) throw failed

  const total = branches.count ?? 0
  const doneCount = Math.min(done.count ?? 0, total)
  const deadline = deadlineFor(year)
  return NextResponse.json({
    type, year,
    canSubmit: role !== "visitor",
    canAddBranches: role === "admin" || role === "manager",
    total,
    done: doneCount,
    pending: total - doneCount,
    today: uploaded.count ?? 0,
    deadline,
    daysLeft: Math.round((Date.parse(deadline) - Date.parse(today)) / 86_400_000),
  })
}
