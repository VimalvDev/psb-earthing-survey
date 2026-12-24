import { NextResponse } from "next/server"
import { requireUser } from "@/lib/server/require-user"
import { createAdminClient } from "@/lib/supabase/admin"
import { ALL_STATES } from "@/features/summary/states"

const text = (v: unknown, max = 300) => (typeof v === "string" ? v.trim().slice(0, max) : "")

// POST /api/branches → add one AMC or New Implementation branch (report_type). Admins and managers only.
export async function POST(request: Request) {
  const { caller, error } = await requireUser()
  if (error) return error
  if (!caller.isAdmin && caller.engineer?.role !== "manager") {
    return NextResponse.json({ error: "Only admins and managers can add branches" }, { status: 403 })
  }

  const body = await request.json().catch(() => null)
  // Older clients send no type: they only added New Implementation branches
  const reportType = body?.report_type ?? "installation"
  if (reportType !== "amc" && reportType !== "installation") {
    return NextResponse.json({ error: "Unknown report type." }, { status: 400 })
  }
  const bic = text(body?.bic, 20).toUpperCase()
  const address = text(body?.address)
  const poNo = text(body?.po_no, 100)
  const poDate = text(body?.po_date, 10)
  const state = ALL_STATES.find((s) => s.label.toLowerCase() === text(body?.state).toLowerCase())

  if (!/^[A-Z0-9-]+$/.test(bic)) return NextResponse.json({ error: "Enter a branch code (letters and numbers)." }, { status: 400 })
  if (!address) return NextResponse.json({ error: "Enter the branch address." }, { status: 400 })
  if (!state) return NextResponse.json({ error: "Choose a state." }, { status: 400 })
  // AMC branches were added without a PO before; New Implementation ones always have one
  if (!poNo && reportType === "installation") return NextResponse.json({ error: "Enter the PO number." }, { status: 400 })
  if (poDate && (!/^\d{4}-\d{2}-\d{2}$/.test(poDate) || Number.isNaN(Date.parse(poDate)))) {
    return NextResponse.json({ error: "Enter a valid PO date." }, { status: 400 })
  }

  const db = createAdminClient()
  // Branch codes are unique across AMC and New Implementation
  const { data: existing, error: findError } = await db.from("branches").select("report_type").eq("bic", bic).maybeSingle()
  if (findError) return NextResponse.json({ error: "Could not check the branch code. Try again." }, { status: 500 })
  if (existing) {
    const list = existing.report_type === "installation" ? "New Implementation" : "AMC"
    return NextResponse.json({ error: `Branch ${bic} is already in the ${list} list.` }, { status: 409 })
  }

  const { error: insertError } = await db.from("branches").insert({
    bic,
    branch_name: text(body?.branch_name) || null,
    address,
    // Stored in capitals, like every existing branch
    state: state.label.toUpperCase(),
    district: text(body?.district).toUpperCase() || null,
    zone: text(body?.zone).toUpperCase() || null,
    report_type: reportType,
    po_no: poNo || null,
    po_date: poDate || null,
  })
  if (insertError) {
    if (insertError.code === "23505") return NextResponse.json({ error: `Branch ${bic} already exists.` }, { status: 409 })
    console.error("add branch", insertError.message)
    return NextResponse.json({ error: "Could not add the branch. Try again." }, { status: 500 })
  }
  return NextResponse.json({ ok: true, bic })
}
