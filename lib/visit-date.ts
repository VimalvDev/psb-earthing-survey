/** Adds the dashes while someone types DD-MM-YYYY. */
export function formatVisitDateInput(next: string, prev: string): string {
  // Leave deletions alone, or backspace could never get past an automatic dash
  if (next.length < prev.length) return next
  // "1-" or "1/" becomes "01-"
  const digits = next.replace(/\b\d(?=\D)/g, "0$&").replace(/\D/g, "").slice(0, 8)
  const parts = [digits.slice(0, 2), digits.slice(2, 4), digits.slice(4)].filter(Boolean)
  return parts.join("-") + (digits.length === 2 || digits.length === 4 ? "-" : "")
}

/** DD-MM-YYYY to YYYY-MM-DD. Blank uses the upload date; an incomplete or impossible date is null. */
export function visitDateToIso(input: string | null | undefined, uploadedAt: Date): string | null {
  const text = input?.trim()
  if (!text) {
    // Local calendar day: toISOString() is UTC, still yesterday until 05:30 in India
    const pad = (n: number) => String(n).padStart(2, "0")
    return `${uploadedAt.getFullYear()}-${pad(uploadedAt.getMonth() + 1)}-${pad(uploadedAt.getDate())}`
  }
  const match = /^(\d{2})-(\d{2})-(\d{4})$/.exec(text)
  if (!match) return null
  const [, dd, mm, yyyy] = match
  const date = new Date(+yyyy, +mm - 1, +dd)
  return date.getMonth() === +mm - 1 && date.getDate() === +dd ? `${yyyy}-${mm}-${dd}` : null
}

export const VISIT_DATE_ERROR = "Date of visit must be a real date in DD-MM-YYYY format, or left blank"
