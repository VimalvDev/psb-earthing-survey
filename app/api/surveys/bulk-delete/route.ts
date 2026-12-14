import { NextRequest, NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"
import { createAdminClient } from "@/lib/supabase/admin"

const ADMIN_EMAILS = ["psbsisify@gmail.com", "vimalverma8287@gmail.com"]
const MAX_BATCH_SIZE = 100
const STORAGE_LIST_CONCURRENCY = 10

// POST /api/surveys/bulk-delete — admin only, deletes up to MAX_BATCH_SIZE surveys per call
export async function POST(req: NextRequest) {
  try {
    const supabase = await createClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const isAdminEmail = ADMIN_EMAILS.includes(user.email ?? "")
    const admin = createAdminClient()

    const { data: engineer } = await admin
      .from("engineers")
      .select("role")
      .or(`email.eq.${user.email},gmail.eq.${user.email}`)
      .single()

    const canDelete = isAdminEmail || engineer?.role === "admin"
    if (!canDelete) {
      return NextResponse.json({ error: "Forbidden — admin only" }, { status: 403 })
    }

    const body = await req.json().catch(() => null)
    const rawIds: unknown = body?.ids

    if (!Array.isArray(rawIds) || rawIds.length === 0) {
      return NextResponse.json(
        { error: "ids must be a non-empty array of survey IDs." },
        { status: 400 }
      )
    }

    const ids = Array.from(
      new Set(
        rawIds.filter((id): id is string => typeof id === "string" && id.trim().length > 0)
      )
    )

    if (ids.length === 0) {
      return NextResponse.json({ error: "No valid survey IDs provided." }, { status: 400 })
    }

    if (ids.length > MAX_BATCH_SIZE) {
      return NextResponse.json(
        { error: `Batch size exceeds limit of ${MAX_BATCH_SIZE} records per request.` },
        { status: 400 }
      )
    }

    // Fetch survey_id values first so we can clean up associated photos in storage
    const { data: surveysToDelete, error: fetchError } = await admin
      .from("surveys")
      .select("id, survey_id")
      .in("id", ids)

    if (fetchError) {
      console.error("Bulk delete fetch error:", fetchError)
      return NextResponse.json({ error: fetchError.message }, { status: 500 })
    }

    const rows = surveysToDelete ?? []
    if (rows.length === 0) {
      return NextResponse.json({ success: true, deletedCount: 0, deletedIds: [] })
    }

    // Collect storage file paths for all surveys in this batch (bounded concurrency)
    const surveyIds = rows
      .map((r) => r.survey_id)
      .filter((sid): sid is string => typeof sid === "string" && sid.length > 0)

    const pathsToRemove: string[] = []
    for (let i = 0; i < surveyIds.length; i += STORAGE_LIST_CONCURRENCY) {
      const chunk = surveyIds.slice(i, i + STORAGE_LIST_CONCURRENCY)
      const listResults = await Promise.all(
        chunk.map(async (sid) => {
          const { data: files, error: listErr } = await admin.storage
            .from("survey-photos")
            .list(sid)
          if (listErr || !files || files.length === 0) return []
          return files.map((f) => `${sid}/${f.name}`)
        })
      )
      for (const paths of listResults) {
        pathsToRemove.push(...paths)
      }
    }

    // Remove storage objects in chunks of 100
    for (let i = 0; i < pathsToRemove.length; i += 100) {
      const pathChunk = pathsToRemove.slice(i, i + 100)
      const { error: removeErr } = await admin.storage
        .from("survey-photos")
        .remove(pathChunk)
      if (removeErr) {
        console.warn("Bulk delete storage cleanup warning:", removeErr)
      }
    }

    const existingIds = rows.map((r) => r.id)
    const { error: deleteError, count } = await admin
      .from("surveys")
      .delete({ count: "exact" })
      .in("id", existingIds)

    if (deleteError) {
      console.error("Bulk delete surveys error:", deleteError)
      return NextResponse.json({ error: deleteError.message }, { status: 500 })
    }

    return NextResponse.json({
      success: true,
      deletedCount: count ?? existingIds.length,
      deletedIds: existingIds,
    })
  } catch (err) {
    console.error("Bulk delete unexpected error:", err)
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Internal server error" },
      { status: 500 }
    )
  }
}
