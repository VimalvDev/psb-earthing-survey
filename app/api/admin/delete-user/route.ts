import { NextResponse } from "next/server"
import { requireUser } from "@/lib/server/require-user"
import { createAdminClient } from "@/lib/supabase/admin"

export async function POST(req: Request) {
  try {
    const { userId } = await req.json()
    if (!userId) return NextResponse.json({ error: "Missing userId" }, { status: 400 })

    const { caller, error: authError } = await requireUser({ admin: true })
    if (authError) return authError

    if (userId === caller.engineer?.id) {
      return NextResponse.json({ error: "You can't delete your own account." }, { status: 400 })
    }

    const admin = createAdminClient()

    // Get engineer's email before deleting the row
    const { data: target } = await admin
      .from("engineers")
      .select("email")
      .eq("id", userId)
      .single()

    // Delete engineers row first
    const { error: deleteRowError } = await admin
      .from("engineers")
      .delete()
      .eq("id", userId)

    if (deleteRowError) return NextResponse.json({ error: deleteRowError.message }, { status: 500 })

    // Find and delete auth account
    if (target?.email) {
      let page = 1
      while (true) {
        const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 200 })
        if (error) break

        const match = data.users.find(
          (u) => u.email?.toLowerCase() === target.email!.toLowerCase()
        )
        if (match) {
          await admin.auth.admin.deleteUser(match.id)
          break
        }
        if (data.users.length < 200) break
        page++
      }
    }

    return NextResponse.json({ success: true })
  } catch (err) {
    console.error("[delete-user] error:", err)
    return NextResponse.json({ error: err instanceof Error ? err.message : "Internal server error" }, { status: 500 })
  }
}