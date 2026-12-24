import { NextResponse } from "next/server"
import type { User } from "@supabase/supabase-js"
import { createClient } from "@/lib/supabase/server"
import { createAdminClient } from "@/lib/supabase/admin"
import { perfLog } from "@/lib/perf-log" // PERF-TEMP

// Legacy super-admins that are treated as admin even if their engineers row says otherwise.
// This is the only place this list may live.
const SUPER_ADMIN_EMAILS = ["psbsisify@gmail.com", "vimalverma8287@gmail.com"]

export type EngineerProfile = {
  id: string
  name: string | null
  emp_id: string | null
  email: string | null
  gmail: string | null
  role: "admin" | "manager" | "engineer" | "visitor" | null
  allowed_years: string[] | null
}

export type Caller = {
  user: User
  engineer: EngineerProfile | null
  isAdmin: boolean
}

/**
 * Verifies the session cookie with Supabase Auth and loads the caller's engineers row
 * (matched by email or gmail, read with the service role so it doesn't depend on RLS).
 *
 *   const { caller, error } = await requireUser({ admin: true })
 *   if (error) return error
 */
export async function requireUser(
  opts: { admin?: boolean } = {}
): Promise<{ caller: Caller; error?: undefined } | { caller?: undefined; error: NextResponse }> {
  const t0 = performance.now() // PERF-TEMP
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  const authMs = performance.now() - t0 // PERF-TEMP
  if (!user?.email) {
    return { error: NextResponse.json({ error: "Unauthorized" }, { status: 401 }) }
  }

  const email = user.email.toLowerCase()
  const { data: engineer } = await createAdminClient()
    .from("engineers")
    .select("id, name, emp_id, email, gmail, role, allowed_years")
    .or(`email.eq."${email}",gmail.eq."${email}"`)
    .maybeSingle()

  perfLog("requireUser", { getUserMs: authMs, engineerMs: performance.now() - t0 - authMs }) // PERF-TEMP

  const isAdmin = engineer?.role === "admin" || SUPER_ADMIN_EMAILS.includes(email)
  if (opts.admin && !isAdmin) {
    return { error: NextResponse.json({ error: "Forbidden — admin only" }, { status: 403 }) }
  }

  return { caller: { user, engineer: (engineer as EngineerProfile | null) ?? null, isAdmin } }
}
