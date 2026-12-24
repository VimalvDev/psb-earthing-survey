"use client"

import { use } from "react"
import { REPORT_TYPE_LABELS, ReportType } from "@/features/records/types"
import { useDashboardYear } from "@/features/dashboard/hooks"
import { ProgressCard } from "@/features/dashboard/components/progress-card"
import { YearSelect } from "@/features/dashboard/components/year-select"

export default function DashboardPage({ searchParams }: { searchParams: Promise<{ year?: string }> }) {
  const { years, year, noAccess } = useDashboardYear(use(searchParams).year)

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-gray-900 sm:text-2xl">Dashboard</h1>
          <p className="mt-0.5 text-[13px] text-gray-500">Reports done out of all branches. Open a block to see what is pending.</p>
        </div>
        <YearSelect years={years} year={year} />
      </div>

      {noAccess ? (
        <p className="rounded-xl border border-dashed border-gray-200 bg-gray-50 p-8 text-center text-sm text-gray-500">
          Your account has no financial year assigned.
        </p>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {(Object.keys(REPORT_TYPE_LABELS) as ReportType[]).map((type) => (
            <ProgressCard key={type} type={type} year={year} />
          ))}
        </div>
      )}
    </div>
  )
}
