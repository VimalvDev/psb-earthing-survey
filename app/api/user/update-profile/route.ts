import { NextResponse } from "next/server"
import { requireUser } from "@/lib/server/require-user"
import { createAdminClient } from "@/lib/supabase/admin"

export async function POST(req: Request) {
  try {
    const { name, designation, mobile_number, gmail } = await req.json()

    // Matches the profile by email OR gmail, so it still works after the auth email
    // has been switched to the user's gmail.
    const { caller, error: authError } = await requireUser()
    if (authError) return authError
    const { user, engineer } = caller

    if (!engineer?.email) {
      return NextResponse.json({ error: "Profile not found" }, { status: 404 })
    }

    const admin = createAdminClient()
    const targetEmail = gmail?.trim() || engineer.email

    // If target email is different from current auth email, update it
    if (user.email?.toLowerCase() !== targetEmail.toLowerCase()) {
      const { error: emailError } = await admin.auth.admin.updateUserById(user.id, {
        email: targetEmail,
        email_confirm: true,
      })
      if (emailError) {
        return NextResponse.json({ error: emailError.message }, { status: 500 })
      }
    }

    // Update engineers table
    const { error: updateError } = await admin
      .from("engineers")
      .update({ name, designation, mobile_number, gmail: gmail?.trim() || null })
      .eq("id", engineer.id)

    if (updateError) {
      return NextResponse.json({ error: updateError.message }, { status: 500 })
    }

    return NextResponse.json({ success: true, newEmail: targetEmail })
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}
