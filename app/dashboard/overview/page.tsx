"use client"

import { use, useRef, useState } from "react"
import { TabIndicator } from "@/components/app/tab-indicator"
import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import { FiList, FiPlus } from "react-icons/fi"
import { formatDate, REPORT_TYPE_LABELS, ReportType } from "@/features/records/types"
import { ExportControls } from "@/features/summary/components/export-controls"
import { useDashboard, useDashboardSummary, type DashboardSummary } from "@/features/dashboard/use-dashboard"
import { C, CardSkeleton, fmt, Opener, ProgressSection, StatesSection } from "@/features/dashboard/components/overview-cards"
import { WeeklyChart } from "@/features/dashboard/components/weekly-chart"
import { AddBranchDialog } from "@/features/dashboard/components/add-branch-dialog"
import { Presence } from "@/components/app/presence"
import { ListPanel, PanelList } from "@/features/dashboard/components/list-panel"

const WORK: Record<ReportType, string> = { amc: "AMC earthing work", installation: "New implementation work" }

export default function DashboardPage({ searchParams }: { searchParams: Promise<{ type?: string; year?: string }> }) {
  const params = use(searchParams)
  const type: ReportType = params.type === "installation" ? "installation" : "amc"
  const router = useRouter()
  const pathname = usePathname()

  // Two requests at once: the summary (row counts, fast) fills the header and Progress card first,
  // the full read (every row) then fills the chart and states. Each part shows as soon as it arrives.
  const { data, dashboard: d, error, refetch, isRefetching } = useDashboard(type, params.year)
  const { data: summaryData } = useDashboardSummary(type, params.year)
  const summary = summaryData && !("noAccess" in summaryData) ? (summaryData as DashboardSummary) : undefined
  const s: DashboardSummary | undefined = d ?? summary
  const noAccess = (!!data && "noAccess" in data) || (!d && !!summaryData && "noAccess" in summaryData)
  const year = s?.year ?? params.year

  const go = (next: { type?: ReportType; year?: string }) => {
    const y = next.year ?? year
    router.replace(`${pathname}?${new URLSearchParams({ type: next.type ?? type, ...(y && { year: y }) })}`, { scroll: false })
  }

  const [list, setList] = useState<PanelList | null>(null)
  const [addingBranch, setAddingBranch] = useState(false)
  const opener = useRef<HTMLElement | null>(null)
  const open: Opener = (next, from) => {
    opener.current = from
    setList(next)
  }

  const heading = !s
    ? null
    : s.total === 0
      ? REPORT_TYPE_LABELS[type]
      : s.pending === 0
        ? "All branches visited"
        : `${fmt(s.pending)} ${s.pending === 1 ? "branch" : "branches"} still to visit`
  const today = new Date().toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" })
  const po = d?.type === "installation" ? d.purchaseOrders : []

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-8">
        {/* Title and buttons share a row only from xl: beside the sidebar, four buttons need the room */}
        <div className="mb-2 flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
          <div>
            {heading ? (
              <h1 className="text-xl font-bold tracking-tight text-gray-900 sm:text-2xl">{heading}</h1>
            ) : noAccess ? (
              <h1 className="text-xl font-bold tracking-tight text-gray-900 sm:text-2xl">Dashboard</h1>
            ) : (
              <h1 aria-label="Loading" className="h-7 w-64 max-w-full animate-pulse rounded-md bg-gray-100 sm:h-8" />
            )}
            <p className="mt-0.5 text-[13px] text-gray-500">
              {WORK[type]}, as of {today}
            </p>
            {po.length > 0 && (
              <p className="mt-1 text-[13px] text-gray-500">
                PO no <span className="font-semibold text-gray-900">{po[0].po_no}</span>
                {po[0].po_date && (
                  <>
                    , PO date <span className="font-semibold text-gray-900">{formatDate(po[0].po_date)}</span>
                  </>
                )}
                {po.length > 1 && `, +${po.length - 1} more`}
              </p>
            )}
          </div>
          <div className="flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center">
            {data && data.years.length > 1 ? (
              <select
                aria-label="Financial year"
                value={year}
                onChange={(e) => go({ year: e.target.value })}
                className="w-full appearance-none rounded-lg border border-gray-200 bg-white px-3.5 py-2 text-[13px] font-semibold text-gray-700 outline-none transition focus:border-[#027D3F] focus:ring-1 focus:ring-[#027D3F] sm:w-auto"
              >
                {data.years.map((y) => (
                  <option key={y} value={y}>
                    FY {y}
                  </option>
                ))}
              </select>
            ) : year ? (
              <div className="rounded-lg border border-gray-200 bg-white px-3.5 py-2 text-[13px] font-semibold text-gray-700">FY {year}</div>
            ) : null}
            <Link
              href={`/dashboard/records?category=${type}${year ? `&year=${year}` : ""}`}
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-gray-200 bg-white px-4 py-2 text-[13px] font-semibold text-gray-700 transition hover:bg-gray-50 hover:text-gray-900 sm:w-auto"
            >
              <FiList size={14} />
              View Records
            </Link>
            {/* Admins and managers only; the server checks the role again */}
            {s?.canAddBranches && (
              <button
                type="button"
                onClick={() => setAddingBranch(true)}
                className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-gray-200 bg-white px-4 py-2 text-[13px] font-semibold text-gray-700 transition hover:bg-gray-50 hover:text-gray-900 sm:w-auto"
              >
                <FiPlus size={14} />
                Add branch
              </button>
            )}
            {s?.canSubmit && (
              <Link
                href="/dashboard/survey"
                className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#027D3F] px-4 py-2 text-[13px] font-semibold text-white transition hover:bg-[#02612f] sm:w-auto"
              >
                <FiPlus size={14} />
                New survey
              </Link>
            )}
          </div>
        </div>

        <div role="group" aria-label="Report type" className="relative flex items-center gap-1 border-b border-gray-200">
          {(Object.keys(REPORT_TYPE_LABELS) as ReportType[]).map((key) => (
            <button
              key={key}
              type="button"
              aria-pressed={type === key}
              data-tab-active={type === key}
              onClick={() => go({ type: key })}
              className={`relative rounded-t-lg px-4 py-2.5 text-[13px] font-semibold transition-colors outline-none focus-visible:ring-2 focus-visible:ring-[#027D3F] ${
                type === key ? "text-[#027D3F]" : "text-gray-400 hover:text-gray-600"
              }`}
            >
              {REPORT_TYPE_LABELS[key]}
            </button>
          ))}
          <TabIndicator activeKey={type} />
        </div>

        {s && (s.pending > 0 || type === "amc") && (
          <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
            {s.pending > 0 ? (
              <button
                type="button"
                className={C.btn}
                onClick={(e) => open({ kind: "pending", title: "Pending branches" }, e.currentTarget)}
              >
                See pending branches
              </button>
            ) : (
              <span />
            )}
            {/* The Excel covers both lists; the edit sheet and report images are AMC only */}
            {type === "amc" && <ExportControls year={s.year} />}
          </div>
        )}
      </div>

      {noAccess ? (
        <p className="rounded-xl border border-dashed border-gray-200 bg-gray-50 p-8 text-center text-sm text-gray-500">
          Your account has no financial year assigned.
        </p>
      ) : (
        // Keyed by tab so switching AMC / New Implementation fades the new content in
        <div key={type} className="motion-fade flex flex-col gap-4">
          <div className="grid gap-4 lg:grid-cols-2">
            {s ? <ProgressSection s={s} /> : <CardSkeleton title="Progress" rows={4} />}
            {d ? <WeeklyChart s={d} /> : !error && <CardSkeleton title="This week" rows={4} />}
          </div>
          {error ? (
            <div className="rounded-xl border border-red-200 bg-red-50 px-5 py-8 text-center" role="alert">
              <p className="text-[13px] text-red-700">Failed to load the dashboard. Check your connection and try again.</p>
              <button type="button" className={`${C.btn} mt-4`} disabled={isRefetching} onClick={() => refetch()}>
                {isRefetching ? "Trying again" : "Try again"}
              </button>
            </div>
          ) : d ? (
            <StatesSection states={d.states} type={d.type} year={d.year} />
          ) : (
            <CardSkeleton title="States" rows={8} />
          )}
        </div>
      )}

      <Presence>
        {addingBranch && s && <AddBranchDialog type={s.type} po={po[0]} onClose={() => setAddingBranch(false)} />}
      </Presence>

      {s && <ListPanel list={list} type={s.type} year={s.year} returnFocus={opener} onClose={() => setList(null)} />}
    </div>
  )
}
