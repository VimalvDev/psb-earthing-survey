import { NextRequest, NextResponse } from "next/server"
import { requireUser } from "@/lib/server/require-user"
import { createAdminClient } from "@/lib/supabase/admin"
import { perfLog } from "@/lib/perf-log" // PERF-TEMP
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
// GET /api/dashboard?type=amc&year=2026-27&list=pending  → pending branches (&state, &q, &sort, &offset, &limit)
// GET /api/dashboard?type=amc&year=2026-27&list=reports  → done reports of one state, as Records cards (same params)
export async function GET(req: NextRequest) {
  const t0 = performance.now() // PERF-TEMP
  const { caller, error } = await requireUser()
  if (error) return error
  if (!caller.engineer && !caller.isAdmin) return NextResponse.json({ error: "Forbidden" }, { status: 403 })

  const params = req.nextUrl.searchParams
  const type: DashboardType = params.get("type") === "installation" ? "installation" : "amc"
  const role = caller.isAdmin ? "admin" : caller.engineer?.role
  const allowed = caller.engineer?.allowed_years ?? []

  try {
    // Service role, so every year rule is enforced here rather than by RLS
    const tRead = performance.now() // PERF-TEMP
    const { branches, reports: allReports } = await readScope(createAdminClient(), type)
    perfLog("api/dashboard", { list: params.get("list") ?? "stats", authMs: tRead - t0, readMs: performance.now() - tRead }) // PERF-TEMP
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
    return NextResponse.json({ type, year, years, canSubmit: role !== "visitor", ...stats })
  } catch (e) {
    console.error("dashboard", e)
    return NextResponse.json({ error: "Could not load the dashboard" }, { status: 500 })
  }
}
