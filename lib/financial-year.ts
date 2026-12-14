/**
 * Derive financial year (April–March) from a YYYY-MM-DD date string.
 *
 * Parses calendar components directly to avoid timezone-related
 * Date-object shifts that could move a date across month boundaries.
 *
 * Examples:
 *   2025-03-31 => "2024-25"
 *   2025-04-01 => "2025-26"
 *   2026-10-29 => "2026-27"
 */
export function deriveFinancialYear(visitDate: string): string | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(visitDate?.trim?.() ?? "")
  if (!match) return null

  const year = parseInt(match[1], 10)
  const month = parseInt(match[2], 10)

  if (month < 1 || month > 12) return null
  const day = parseInt(match[3], 10)
  if (day < 1 || day > 31) return null

  // April (4) onward → FY starts this calendar year
  // Jan–Mar (1-3)   → FY starts previous calendar year
  const fyStart = month >= 4 ? year : year - 1
  const fyEnd = (fyStart + 1) % 100 // last two digits

  return `${fyStart}-${fyEnd.toString().padStart(2, "0")}`
}

/** "2025-26" => "2026-27"; returns null for anything that isn't a FY string. */
export function nextFinancialYear(fy: string): string | null {
  const match = /^(\d{4})-\d{2}$/.exec(fy)
  if (!match) return null
  const start = parseInt(match[1], 10) + 1
  return `${start}-${((start + 1) % 100).toString().padStart(2, "0")}`
}
