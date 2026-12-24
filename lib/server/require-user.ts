import { cache } from "react"
import { NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"
import { createAdminClient } from "@/lib/supabase/admin"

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
  /** From the verified session token: the auth user id and email */
  user: { id: string; email: string }
  engineer: EngineerProfile | null
  isAdmin: boolean
}

/**
 * Verifies the session token and loads the caller's engineers row (matched by email or gmail,
 * read with the service role so it doesn't depend on RLS). Runs once per server request:
 * React cache() shares the result between everything that asks during that request.
 * The engineers row is read on every request, so a removed user or a changed role applies at once.
 */
const loadCaller = cache(async (): Promise<Caller | null> => {
  const supabase = await createClient()
  // getClaims() checks the token's signature locally against the project's signing keys
  // (no Auth server call), and refreshes an expired session through getSession() first
  const { data } = await supabase.auth.getClaims()
  const claims = data?.claims
  if (!claims?.sub || typeof claims.email !== "string" || !claims.email) return null

  const email = claims.email.toLowerCase()
  const { data: engineer } = await createAdminClient()
    .from("engineers")
    .select("id, name, emp_id, email, gmail, role, allowed_years")
    .or(`email.eq."${email}",gmail.eq."${email}"`)
    .maybeSingle()

  const isAdmin = engineer?.role === "admin" || SUPER_ADMIN_EMAILS.includes(email)
  return { user: { id: claims.sub, email: claims.email }, engineer: (engineer as EngineerProfile | null) ?? null, isAdmin }
})

/**
 *   const { caller, error } = await requireUser({ admin: true })
 *   if (error) return error
 */
export async function requireUser(
  opts: { admin?: boolean } = {}
): Promise<{ caller: Caller; error?: undefined } | { caller?: undefined; error: NextResponse }> {
  const caller = await loadCaller()
  if (!caller) {
    return { error: NextResponse.json({ error: "Unauthorized" }, { status: 401 }) }
  }
  if (opts.admin && !caller.isAdmin) {
    return { error: NextResponse.json({ error: "Forbidden — admin only" }, { status: 403 }) }
  }
  return { caller }
}
