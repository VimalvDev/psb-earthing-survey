import { NextResponse } from "next/server"
import { requireUser } from "@/lib/server/require-user"
import { createAdminClient } from "@/lib/supabase/admin"

export async function POST(req: Request) {
  const { userId, newPassword } = await req.json()

  if (!userId || !newPassword || newPassword.length < 8) {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 })
  }

  // Verify the caller is logged in and is an admin
  const { error: authError } = await requireUser({ admin: true })
  if (authError) return authError

  const admin = createAdminClient()

  // Look up the target engineer's identifiers
  const { data: target } = await admin
    .from("engineers")
    .select("email, gmail, emp_id")
    .eq("id", userId)
    .single()

  const candidateEmails = [
    target?.email?.trim().toLowerCase(),
    target?.gmail?.trim().toLowerCase(),
    target?.emp_id
      ? `${target.emp_id.trim().replace(/\s+/g, "").toLowerCase()}@psb.co.in`
      : null,
  ].filter((e): e is string => Boolean(e))

  if (candidateEmails.length === 0) {
    return NextResponse.json({ error: "User has no email on file" }, { status: 400 })
  }

  // Find the matching auth account and set the new password
  let authUserId: string | null = null
  let page = 1

  while (!authUserId) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 200 })
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })

    const match = data.users.find(
      (u) => u.email && candidateEmails.includes(u.email.toLowerCase())
    )
    if (match) authUserId = match.id
    if (data.users.length < 200) break
    page += 1
  }

  if (!authUserId) {
    return NextResponse.json({ error: "No matching auth account found for this email" }, { status: 404 })
  }

  const { error: updateError } = await admin.auth.admin.updateUserById(authUserId, {
    password: newPassword,
  })

  if (updateError) {
    return NextResponse.json({ error: updateError.message }, { status: 500 })
  }

  return NextResponse.json({ success: true })
}
