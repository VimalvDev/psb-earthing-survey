import { NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"
import { resolveLoginEmail } from "@/lib/supabase/login-email"

// POST /api/auth/forgot-password  { identifier } — sends the Supabase reset email
export async function POST(req: Request) {
  const body = await req.json().catch(() => null)
  const identifier = typeof body?.identifier === "string" ? body.identifier : ""

  if (!identifier.trim()) {
    return NextResponse.json({ error: "Please enter your User ID or email." }, { status: 400 })
  }

  const email = await resolveLoginEmail(identifier)
  if (!email) {
    return NextResponse.json({ error: "User ID not found. Contact your admin." }, { status: 404 })
  }

  const supabase = await createClient()
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${new URL(req.url).origin}/reset-password`,
  })
  if (error) {
    return NextResponse.json({ error: "Failed to send reset email. Please try again." }, { status: 500 })
  }

  return NextResponse.json({ success: true })
}
