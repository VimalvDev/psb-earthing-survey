import { NextRequest, NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"
import { requireUser } from "@/lib/server/require-user"
import { createAdminClient } from "@/lib/supabase/admin"
import { isValidSitePhoto } from "@/lib/survey-photo-url"
import { deriveFinancialYear } from "@/lib/financial-year"
import { normalizeState } from "@/features/summary/states"

// Columns a client may set on insert; everything else is server-controlled.
const INSERTABLE_COLUMNS = [
  "survey_id", "bic", "branch_name", "zone", "district", "state", "address",
  "manager_name", "phone_no", "phone_no_alt", "visit_date", "survey_type",
  "readings", "equipment", "checklist", "overall_status", "remarks",
  "next_inspection_date", "site_photo", "signature",
] as const

// GET /api/surveys  — list all surveys (admin sees all, engineer sees own)
export async function GET(req: NextRequest) {
  const { caller, error: authError } = await requireUser()
  if (authError) return authError
  const supabase = await createClient()

  let query = supabase
    .from("surveys")
    .select("*")
    .order("created_at", { ascending: false })

  // Engineers only see their own submissions
  if (!caller.isAdmin) {
    if (!caller.engineer?.emp_id) return NextResponse.json({ surveys: [] })
    query = query.eq("surveyor_emp_id", caller.engineer.emp_id)
  }

  const { data, error } = await query

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ surveys: data })
}

// POST /api/surveys  — submit a new survey
export async function POST(req: NextRequest) {
  const { caller, error: authError } = await requireUser()
  if (authError) return authError
  const { user, engineer, isAdmin } = caller
  const supabase = await createClient()
  const adminClient = createAdminClient()

  if (engineer?.role === "visitor") {
    return NextResponse.json({ error: "Visitors cannot submit surveys" }, { status: 403 })
  }

  const body = await req.json()

  const {
    surveyor_name,
    surveyor_designation,
    surveyor_mobile,
    surveyor_emp_id: formEmpId,
    surveyor_email: formSurveyorEmail,
  } = body;

  const restBody: Record<string, unknown> = {}
  for (const col of INSERTABLE_COLUMNS) {
    if (body[col] !== undefined) restBody[col] = body[col]
  }

  if (!isValidSitePhoto(restBody.site_photo)) {
    return NextResponse.json({ error: "Invalid site photo URL." }, { status: 400 })
  }

  // Derive financial_year server-side from the submitted visit_date
  const financialYear = deriveFinancialYear(String(restBody.visit_date ?? ""))
  if (!financialYear) {
    return NextResponse.json(
      { error: "Invalid or missing visit_date. Expected format: YYYY-MM-DD" },
      { status: 400 }
    )
  }

  // Resolve branch_id and report_type from master branches table using the submitted BIC
  const submittedBic = String(restBody.bic ?? "").trim().toUpperCase()
  if (!submittedBic) {
    return NextResponse.json(
      { error: "Branch code (BIC) is required." },
      { status: 400 }
    )
  }

  const { data: branchRow, error: branchError } = await adminClient
    .from("branches")
    .select("id, report_type, state, address")
    .ilike("bic", submittedBic.replace(/[\\%_]/g, (c) => `\\${c}`))
    .single()

  if (branchError || !branchRow) {
    return NextResponse.json(
      { error: "Branch code not found. The branch must exist in the master branches table." },
      { status: 400 }
    )
  }

  const surveyPayload = {
    ...restBody,
    surveyor_name: surveyor_name || null,
    surveyor_designation: surveyor_designation || null,
    surveyor_mobile: surveyor_mobile || null,
    surveyor_emp_id: formEmpId || engineer?.emp_id || null,
    surveyor_email: isAdmin ? (formSurveyorEmail || user.email) : user.email,
    created_at: new Date().toISOString(),
    status: "submitted",
    financial_year: financialYear,
    branch_id: branchRow.id,
    report_type: branchRow.report_type,
    // One spelling per state ("UP" → "UTTAR PRADESH"); blank → from the address, else the branch's
    state:
      normalizeState(restBody.state as string, restBody.address as string) ??
      normalizeState(branchRow.state, branchRow.address) ??
      (restBody.state ?? null),
  }

  const client = isAdmin ? adminClient : supabase;

  const { data, error } = await client
    .from("surveys")
    .insert(surveyPayload)
    .select()
    .single()

  if (error) {
    // PostgreSQL 23505 = unique_violation
    // Only treat the BIC+financial_year index as the duplicate-report business error;
    // other unique violations (e.g. survey_id) keep the generic 500 behavior.
    const isDuplicateReport =
      error.code === "23505" &&
      error.message?.includes("idx_surveys_bic_financial_year_unique")

    if (isDuplicateReport) {
      return NextResponse.json(
        { error: "A report already exists for this branch for the selected financial year." },
        { status: 409 }
      )
    }

    return NextResponse.json({ error: error.message }, { status: 500 })
  }
  return NextResponse.json({ survey: data }, { status: 201 })
}