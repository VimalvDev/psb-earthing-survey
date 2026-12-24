import { NextRequest, NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"
import { createAdminClient } from "@/lib/supabase/admin"
import { isValidSitePhoto } from "@/lib/survey-photo-url"
import { deriveFinancialYear } from "@/lib/financial-year"
import { requireUser } from "@/lib/server/require-user"
import { normalizeState } from "@/features/summary/states"

// Columns an admin may edit; ids, timestamps, financial_year and branch_id stay server-controlled.
const EDITABLE_COLUMNS = [
  "bic", "branch_name", "zone", "district", "state", "address",
  "manager_name", "phone_no", "phone_no_alt", "visit_date", "survey_type",
  "surveyor_emp_id", "surveyor_name", "surveyor_mobile", "surveyor_email", "surveyor_designation",
  "readings", "equipment", "checklist", "overall_status", "remarks",
  "next_inspection_date", "site_photo", "signature",
] as const

// GET /api/surveys/[id]
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params
  const { caller, error: authError } = await requireUser()
  if (authError) return authError
  const supabase = await createClient()

  const { data, error } = await supabase
    .from("surveys")
    .select("*")
    .eq("id", id)
    .single()

  if (error || !data) return NextResponse.json({ error: "Not found" }, { status: 404 })

  if (!caller.isAdmin && (!caller.engineer?.emp_id || data.surveyor_emp_id !== caller.engineer.emp_id)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 })
  }

  return NextResponse.json({ survey: data })
}

// PATCH /api/surveys/[id]  — admin only
export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params
  const { error: authError } = await requireUser({ admin: true })
  if (authError) return authError
  const admin = createAdminClient()

  const body = await req.json()
  const input = body?.surveyUpdate ?? body ?? {}

  const surveyUpdate: Record<string, unknown> = {}
  for (const col of EDITABLE_COLUMNS) {
    if (input[col] !== undefined) surveyUpdate[col] = input[col]
  }

  // One spelling per state, as on submit; an unrecognised state is kept as typed
  if (typeof surveyUpdate.state === "string") {
    surveyUpdate.state = normalizeState(surveyUpdate.state, surveyUpdate.address as string) ?? surveyUpdate.state
  }

  if (!isValidSitePhoto(surveyUpdate.site_photo)) {
    return NextResponse.json({ error: "Invalid site photo URL." }, { status: 400 })
  }

  // Keep the server-derived columns in sync when the fields they come from change.
  // Only recompute on an actual change so legacy rows with odd date formats stay editable.
  const { data: current, error: currentError } = await admin
    .from("surveys")
    .select("visit_date, bic")
    .eq("id", id)
    .single()
  if (currentError || !current) return NextResponse.json({ error: "Not found" }, { status: 404 })

  if (surveyUpdate.visit_date !== undefined && surveyUpdate.visit_date !== current.visit_date) {
    const fy = deriveFinancialYear(String(surveyUpdate.visit_date ?? ""))
    if (!fy) {
      return NextResponse.json(
        { error: "Invalid visit date. Expected format: YYYY-MM-DD" },
        { status: 400 }
      )
    }
    surveyUpdate.financial_year = fy
  }

  const newBic = String(surveyUpdate.bic ?? "").trim().toUpperCase()
  if (surveyUpdate.bic !== undefined && newBic !== String(current.bic ?? "").trim().toUpperCase()) {
    const { data: branchRow } = await admin
      .from("branches")
      .select("id, report_type")
      .ilike("bic", newBic.replace(/[\\%_]/g, (c) => `\\${c}`))
      .maybeSingle()
    if (!newBic || !branchRow) {
      return NextResponse.json(
        { error: "Branch code not found. The branch must exist in the master branches table." },
        { status: 400 }
      )
    }
    surveyUpdate.branch_id = branchRow.id
    surveyUpdate.report_type = branchRow.report_type
  }

  const { data, error } = await admin
    .from("surveys")
    .update({ ...surveyUpdate, updated_at: new Date().toISOString() })
    .eq("id", id)
    .select()
    .single()

  if (error) {
    if (error.code === "23505" && error.message?.includes("idx_surveys_bic_financial_year_unique")) {
      return NextResponse.json(
        { error: "A report already exists for this branch for the selected financial year." },
        { status: 409 }
      )
    }
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
  return NextResponse.json({ survey: data })
}

// DELETE /api/surveys/[id]  — admin only
export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params

  const { error: authError } = await requireUser({ admin: true })
  if (authError) return authError
  const admin = createAdminClient()

  // Use admin client to bypass RLS for delete
  // Fetch survey_id first to delete associated photos
  const { data: surveyToDel } = await admin
    .from("surveys")
    .select("survey_id")
    .eq("id", id)
    .single()

  if (surveyToDel?.survey_id) {
    const { data: files } = await admin.storage.from("survey-photos").list(surveyToDel.survey_id)
    if (files && files.length > 0) {
      const paths = files.map((f) => `${surveyToDel.survey_id}/${f.name}`)
      await admin.storage.from("survey-photos").remove(paths)
    }
  }

  const { error } = await admin
    .from("surveys")
    .delete()
    .eq("id", id)

  if (error) {
    console.error("Delete survey error:", error)
    return NextResponse.json({ error: error.message }, { status: 500 })
  }

  return NextResponse.json({ success: true })
}