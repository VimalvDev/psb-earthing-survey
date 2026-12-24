"use client"

import { use, useState } from "react"
import Link from "next/link"
import { notFound } from "next/navigation"
import { FiArrowLeft, FiSearch } from "react-icons/fi"
import { formatDate, formatDateTimeShort, REPORT_TYPE_LABELS, ReportType } from "@/features/records/types"
import { Pagination } from "@/features/records/components/pagination"
import { useBranchProgress, useDashboardYear } from "@/features/dashboard/hooks"
import { inView, ProgressView } from "@/features/dashboard/progress"
import { YearSelect } from "@/features/dashboard/components/year-select"

const VIEWS: { key: ProgressView; label: string }[] = [
  { key: "all", label: "Total branches" },
  { key: "done", label: "Done" },
  { key: "pending", label: "Pending" },
  { key: "today", label: "Uploaded today" },
]

const PAGE_SIZE = 25

export default function BranchProgressPage({
  params,
  searchParams,
}: {
  params: Promise<{ type: string }>
  searchParams: Promise<{ year?: string }>
}) {
  const type = use(params).type as ReportType
  if (!Object.hasOwn(REPORT_TYPE_LABELS, type)) notFound()

  const { years, year, noAccess } = useDashboardYear(use(searchParams).year)
  const { data: rows, isError } = useBranchProgress(type, year)
  const [view, setView] = useState<ProgressView>("pending")
  const [search, setSearch] = useState("")
  const [page, setPage] = useState(1)

  const isInstallation = type === "installation"
  const term = search.trim().toLowerCase()
  const matches = (rows ?? []).filter(
    (row) =>
      inView(row, view) &&
      (!term ||
        [row.bic, row.branch_name, row.district, row.state, row.po_no].some((v) => v?.toLowerCase().includes(term)))
  )
  const totalPages = Math.max(1, Math.ceil(matches.length / PAGE_SIZE))
  const currentPage = Math.min(page, totalPages)
  const start = (currentPage - 1) * PAGE_SIZE
  const visible = matches.slice(start, start + PAGE_SIZE)

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <Link
            href={`/dashboard/overview${year ? `?year=${year}` : ""}`}
            className="mb-2 inline-flex items-center gap-1.5 text-[13px] font-semibold text-gray-500 hover:text-[#027D3F]"
          >
            <FiArrowLeft size={14} />
            Dashboard
          </Link>
          <h1 className="text-xl font-bold tracking-tight text-gray-900 sm:text-2xl">{REPORT_TYPE_LABELS[type]}</h1>
        </div>
        <YearSelect years={years} year={year} />
      </div>

      {noAccess ? (
        <p className="rounded-xl border border-dashed border-gray-200 bg-gray-50 p-8 text-center text-sm text-gray-500">
          Your account has no financial year assigned.
        </p>
      ) : isError ? (
        <p className="rounded-xl border border-red-200 bg-red-50 p-4 text-[13px] text-red-700">
          Failed to load branches. Please refresh the page.
        </p>
      ) : !rows ? (
        <div className="h-[420px] animate-pulse rounded-xl border border-gray-100 bg-gray-50" />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
            {VIEWS.map(({ key, label }) => (
              <button
                key={key}
                type="button"
                aria-pressed={view === key}
                onClick={() => {
                  setView(key)
                  setPage(1)
                }}
                className={`rounded-xl border px-4 py-3 text-left outline-none transition-colors focus-visible:ring-2 focus-visible:ring-[#027D3F] sm:px-5 sm:py-4 ${
                  view === key ? "border-[#027D3F] bg-[#027D3F]/5" : "border-gray-200 bg-white hover:border-gray-300"
                }`}
              >
                <span className="block text-[13px] font-medium text-gray-500">{label}</span>
                <span className="block text-2xl font-bold text-gray-900 sm:text-3xl">
                  {rows.filter((row) => inView(row, key)).length}
                </span>
              </button>
            ))}
          </div>

          <div className="flex flex-col gap-4 rounded-xl border border-gray-200 bg-white p-4 sm:p-5">
            <div className="relative sm:max-w-xs">
              <FiSearch size={14} className="absolute top-1/2 left-3 -translate-y-1/2 text-gray-400" />
              <input
                type="search"
                aria-label="Search branches"
                placeholder={isInstallation ? "Search branch, place or PO no" : "Search branch or place"}
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value)
                  setPage(1)
                }}
                className="w-full rounded-lg border border-gray-200 py-2 pr-3 pl-9 text-[13px] outline-none focus:border-[#027D3F] focus:ring-1 focus:ring-[#027D3F]"
              />
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-[13px] whitespace-nowrap">
                <thead className="border-b border-gray-200 text-gray-500">
                  <tr className="[&>th]:px-3 [&>th]:py-2.5 [&>th]:font-semibold">
                    <th>Branch code</th>
                    <th>Branch name</th>
                    {/* Fewer columns on narrow screens, so Status stays in view without scrolling */}
                    <th className="hidden xl:table-cell">District</th>
                    <th className="hidden md:table-cell">State</th>
                    {isInstallation && (
                      <>
                        <th>PO no</th>
                        <th>PO date</th>
                      </>
                    )}
                    <th>Status</th>
                    {view !== "pending" && <th>Uploaded on</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 text-gray-700">
                  {visible.map((row) => (
                    <tr key={row.id} className="[&>td]:px-3 [&>td]:py-2.5">
                      <td className="font-semibold text-gray-900">
                        {row.survey ? (
                          <Link
                            href={`/dashboard/records/${row.survey.survey_id}`}
                            className="text-[#027D3F] hover:underline"
                          >
                            {row.bic}
                          </Link>
                        ) : (
                          row.bic
                        )}
                      </td>
                      <td>{row.branch_name || "—"}</td>
                      <td className="hidden xl:table-cell">{row.district || "—"}</td>
                      <td className="hidden md:table-cell">{row.state || "—"}</td>
                      {isInstallation && (
                        <>
                          <td>{row.po_no || "—"}</td>
                          <td>{formatDate(row.po_date)}</td>
                        </>
                      )}
                      <td>
                        <span
                          className={`rounded-md px-2 py-0.5 text-xs font-semibold ${
                            row.survey ? "bg-[#E8F5EE] text-[#027D3F]" : "bg-orange-50 text-orange-700"
                          }`}
                        >
                          {row.survey ? "Done" : "Pending"}
                        </span>
                      </td>
                      {view !== "pending" && <td>{formatDateTimeShort(row.survey?.created_at ?? null)}</td>}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {visible.length === 0 && (
              <p className="rounded-xl border border-dashed border-gray-200 bg-gray-50 p-8 text-center text-sm text-gray-500">
                {rows.length === 0
                  ? "No branches added yet."
                  : term
                    ? "No branches match your search."
                    : view === "today"
                      ? "No reports uploaded today."
                      : view === "pending"
                        ? "Nothing pending. Every branch is done."
                        : "No reports done yet."}
              </p>
            )}
            {visible.length > 0 && (
              <Pagination
                currentPage={currentPage}
                totalPages={totalPages}
                pageStart={start + 1}
                pageEnd={start + visible.length}
                totalRecords={matches.length}
                onPrevious={() => setPage(currentPage - 1)}
                onNext={() => setPage(currentPage + 1)}
              />
            )}
          </div>
        </>
      )}
    </div>
  )
}
