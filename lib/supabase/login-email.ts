import { createAdminClient } from "@/lib/supabase/admin"

// Resolves a login identifier (email or emp_id) to the auth email, server-side only,
// so the browser never needs read access to the engineers table.
export async function resolveLoginEmail(identifier: string): Promise<string | null> {
  const input = identifier.trim()
  if (!input) return null
  if (input.includes("@")) return input

  // Escape LIKE wildcards so "A0_1" can't match other emp_ids
  const pattern = input.replace(/[\\%_]/g, (c) => `\\${c}`)
  const { data, error } = await createAdminClient()
    .from("engineers")
    .select("email, gmail")
    .ilike("emp_id", pattern)
    .single()

  if (error || !data) return null
  return data.gmail || data.email
}
