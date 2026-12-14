import { NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"
import { resolveLoginEmail } from "@/lib/supabase/login-email"

// POST /api/auth/login  { identifier, password } — sets the Supabase session cookies
export async function POST(req: Request) {
  const body = await req.json().catch(() => null)
  const identifier = typeof body?.identifier === "string" ? body.identifier : ""
  const password = typeof body?.password === "string" ? body.password : ""

  if (!identifier.trim() || !password) {
    return NextResponse.json({ error: "Please enter your User ID and password." }, { status: 400 })
  }

  const email = await resolveLoginEmail(identifier)
  if (!email) {
    return NextResponse.json({ error: "User ID not found. Check your ID or contact admin." }, { status: 404 })
  }

  const supabase = await createClient()
  const { error } = await supabase.auth.signInWithPassword({ email, password })
  if (error) {
    return NextResponse.json({ error: "Incorrect password. Try again or contact admin." }, { status: 401 })
  }

  return NextResponse.json({ success: true })
}
