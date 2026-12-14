import { NextResponse } from "next/server"
import { requireUser } from "@/lib/server/require-user"
import { createAdminClient } from "@/lib/supabase/admin"

const ROLES = ["admin", "manager", "engineer", "visitor"]
const FY_PATTERN = /^\d{4}-\d{2}$/

// POST /api/admin/update-user  { userId, role?, allowed_years? } — admin only
// allowed_years: [] = all years, ["NONE"] = no access, otherwise a list of "YYYY-YY" strings.
export async function POST(req: Request) {
  const { caller, error: authError } = await requireUser({ admin: true })
  if (authError) return authError

  const body = await req.json().catch(() => null)
  const userId = body?.userId
  const { role, allowed_years } = body ?? {}

  if (typeof userId !== "string" || !userId) {
    return NextResponse.json({ error: "Missing userId" }, { status: 400 })
  }

  const update: { role?: string; allowed_years?: string[] } = {}

  if (role !== undefined) {
    if (!ROLES.includes(role)) {
      return NextResponse.json({ error: "Invalid role" }, { status: 400 })
    }
    if (userId === caller.engineer?.id && role !== "admin") {
      return NextResponse.json({ error: "You can't remove your own admin role." }, { status: 400 })
    }
    update.role = role
  }

  if (allowed_years !== undefined) {
    const valid =
      Array.isArray(allowed_years) &&
      ((allowed_years.length === 1 && allowed_years[0] === "NONE") ||
        allowed_years.every((y: unknown) => typeof y === "string" && FY_PATTERN.test(y)))
    if (!valid) {
      return NextResponse.json({ error: "Invalid allowed_years" }, { status: 400 })
    }
    update.allowed_years = allowed_years
  }

  if (Object.keys(update).length === 0) {
    return NextResponse.json({ error: "Nothing to update" }, { status: 400 })
  }

  const { data, error } = await createAdminClient()
    .from("engineers")
    .update(update)
    .eq("id", userId)
    .select("id")

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  if (!data || data.length === 0) return NextResponse.json({ error: "User not found" }, { status: 404 })

  return NextResponse.json({ success: true })
}
