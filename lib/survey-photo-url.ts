// Only public URLs in our own `survey-photos` bucket are accepted, so the server never
// fetches attacker-chosen URLs (SSRF) when it builds ZIP exports.
const PHOTO_BASE = new URL(
  "/storage/v1/object/public/survey-photos/",
  process.env.NEXT_PUBLIC_SUPABASE_URL
)

export function isSurveyPhotoUrl(value: unknown): value is string {
  if (typeof value !== "string") return false
  try {
    const url = new URL(value)
    return url.origin === PHOTO_BASE.origin && url.pathname.startsWith(PHOTO_BASE.pathname)
  } catch {
    return false
  }
}

// site_photo is null, a legacy single URL string, or { form?, site?, other? } of URLs.
export function isValidSitePhoto(value: unknown): boolean {
  if (value === null || value === undefined) return true
  if (typeof value === "string") return isSurveyPhotoUrl(value)
  if (typeof value !== "object" || Array.isArray(value)) return false
  return Object.values(value).every((v) => v === "" || v === null || isSurveyPhotoUrl(v))
}
