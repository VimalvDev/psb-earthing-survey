"use client"

import { usePathname, useRouter } from "next/navigation"

/** Keeps the year in the URL so it carries between the dashboard and its detail pages. */
export function YearSelect({ years, year }: { years: string[]; year?: string }) {
  const router = useRouter()
  const pathname = usePathname()
  if (!year) return null

  return (
    <select
      aria-label="Financial year"
      value={year}
      onChange={(e) => router.replace(`${pathname}?year=${e.target.value}`, { scroll: false })}
      className="w-full rounded-lg border border-gray-200 bg-white px-3.5 py-2 text-[13px] font-semibold text-gray-700 outline-none transition focus:border-[#027D3F] focus:ring-1 focus:ring-[#027D3F] sm:w-auto"
    >
      {years.map((y) => (
        <option key={y} value={y}>
          FY {y}
        </option>
      ))}
    </select>
  )
}
