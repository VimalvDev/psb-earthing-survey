"use client"

import { use, useRef, useState } from "react"
import { TabIndicator } from "@/components/app/tab-indicator"
import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import { keepPreviousData, useQuery } from "@tanstack/react-query"
import { FiArrowLeft, FiSearch } from "react-icons/fi"
import { formatDate, ReportType, SurveyRecord } from "@/features/records/types"
import { RecordCard } from "@/features/records/components/record-card"
import { Pagination } from "@/features/records/components/pagination"
import type { ListRow, ListSort } from "@/features/dashboard/stats"
import { stateFromSlug, useDashboard } from "@/features/dashboard/use-dashboard"
import { C, fmt } from "@/features/dashboard/components/overview-cards"

type Tab = "done" | "pending"
const PAGE_SIZE = 20

/** Tab, sort, page and search live in the URL, so Back and Forward step through them. */
type View = { tab: Tab; sort: ListSort; page: number; q: string }

const WORK: Record<ReportType, string> = { amc: "AMC earthing work", installation: "New implementation work" }

export default function StatePage({
  params,
  searchParams,
}: {
  params: Promise<{ state: string }>
  searchParams: Promise<{ type?: string; year?: string; tab?: string; sort?: string; page?: string; q?: string }>
}) {
  const stateKey = stateFromSlug(use(params).state)
  const query = use(searchParams)
  const type: ReportType = query.type === "installation" ? "installation" : "amc"
  const view: View = {
    tab: query.tab === "pending" ? "pending" : "done",
    sort: query.sort === "newest" ? "newest" : "code",
    page: Math.max(1, Number(query.page) || 1),
    q: query.q ?? "",
  }
  const router = useRouter()
  const pathname = usePathname()

  const { dashboard: d, error, isPending, refetch } = useDashboard(type, query.year)
  const row = d?.states.find((s) => s.key === stateKey)
  const back = `/dashboard/overview?type=${type}${d ? `&year=${d.year}` : ""}`

  // push: each tab, sort or page change is a history step; replace: typing a search is not
  const go = (next: Partial<View>, mode: "push" | "replace" = "push") => {
    const v = { ...view, ...next }
    const params = new URLSearchParams({ type, ...(d && { year: d.year }), tab: v.tab, sort: v.sort, page: String(v.page), ...(v.q && { q: v.q }) })
    router[mode](`${pathname}?${params}`, { scroll: next.page !== undefined && next.page !== view.page })
  }

  return (
    <div className="flex flex-col gap-6">
      <div>
        <Link href={back} className="mb-2 inline-flex items-center gap-1.5 text-[13px] font-semibold text-gray-500 hover:text-[#027D3F]">
          <FiArrowLeft size={14} />
          Dashboard
        </Link>
        <h1 className="text-xl font-bold tracking-tight text-gray-900 sm:text-2xl">{row?.label ?? (isPending ? "State" : "State not found")}</h1>
        <p className="mt-0.5 text-[13px] text-gray-500">
          {WORK[type]}
          {d && `, FY ${d.year}`}
          {row && `. ${fmt(row.done)} of ${fmt(row.total)} branches done, ${fmt(row.pending)} left.`}
        </p>
      </div>

      {error ? (
        <div className="rounded-xl border border-red-200 bg-red-50 px-5 py-8 text-center" role="alert">
          <p className="text-[13px] text-red-700">Failed to load this state. Check your connection and try again.</p>
          <button type="button" className={`${C.btn} mt-4`} onClick={() => refetch()}>
            Try again
          </button>
        </div>
      ) : isPending ? (
        <div className="h-[420px] animate-pulse rounded-xl border border-gray-100 bg-gray-50" />
      ) : !d || !row ? (
        <p className="rounded-xl border border-dashed border-gray-200 bg-gray-50 p-8 text-center text-sm text-gray-500">
          This state has no branches in this list.{" "}
          <Link href={back} className="font-semibold text-[#027D3F] hover:underline">
            Back to the dashboard
          </Link>
        </p>
      ) : (
        <>
          <div role="group" aria-label="Show" className="relative flex items-center gap-1 border-b border-gray-200">
            {(
              [
                ["done", `Done ${fmt(row.done)}`],
                ["pending", `Pending ${fmt(row.pending)}`],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                aria-pressed={view.tab === key}
                data-tab-active={view.tab === key}
                onClick={() => key !== view.tab && go({ tab: key, page: 1 })}
                className={`relative rounded-t-lg px-4 py-2.5 text-[13px] font-semibold tabular-nums transition-colors outline-none focus-visible:ring-2 focus-visible:ring-[#027D3F] ${
                  view.tab === key ? "text-[#027D3F]" : "text-gray-400 hover:text-gray-600"
                }`}
              >
                {label}
              </button>
            ))}
            <TabIndicator activeKey={view.tab} />
          </div>
          <StateList view={view} go={go} type={type} year={d.year} stateKey={stateKey} />
        </>
      )}
    </div>
  )
}

type Page<T> = { rows: T[]; total: number; next: number | null }

function StateList({
  view,
  go,
  type,
  year,
  stateKey,
}: {
  view: View
  go: (next: Partial<View>, mode?: "push" | "replace") => void
  type: ReportType
  year: string
  stateKey: string
}) {
  const { tab, sort, page, q } = view
  const [search, setSearch] = useState(q)
  const [shownQ, setShownQ] = useState(q)
  // Back/Forward brings an older search back into the box
  if (q !== shownQ) {
    setShownQ(q)
    setSearch(q)
  }
  // Wait for a pause in typing, then search from page 1
  const typing = useRef<ReturnType<typeof setTimeout>>(undefined)
  const onSearch = (value: string) => {
    setSearch(value)
    clearTimeout(typing.current)
    typing.current = setTimeout(() => value.trim() !== q && go({ q: value.trim(), page: 1 }, "replace"), 300)
  }

  const { data, error, isPending, isPlaceholderData, refetch } = useQuery({
    queryKey: ["dashboard-state", tab, type, year, stateKey, sort, q, page],
    // Pages already opened come straight from the cache when going back to them
    staleTime: 60 * 1000,
    gcTime: 10 * 60 * 1000,
    placeholderData: keepPreviousData,
    queryFn: async ({ signal }) => {
      const params = new URLSearchParams({
        type,
        year,
        list: tab === "done" ? "reports" : "pending",
        state: stateKey,
        sort,
        q,
        offset: String((page - 1) * PAGE_SIZE),
        limit: String(PAGE_SIZE),
      })
      const res = await fetch(`/api/dashboard?${params}`, { signal })
      if (!res.ok) throw new Error("Could not load this list")
      return (await res.json()) as Page<SurveyRecord> | Page<ListRow>
    },
  })
  const rows: unknown[] = data?.rows ?? []
  const total = data?.total ?? 0
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))
  const start = (page - 1) * PAGE_SIZE

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative sm:w-80">
          <FiSearch size={14} className="absolute top-1/2 left-3 -translate-y-1/2 text-gray-400" />
          <input
            type="search"
            aria-label="Search this state"
            placeholder={tab === "done" ? "Search branch code, name or district" : "Search code, address, district or zone"}
            value={search}
            onChange={(e) => onSearch(e.target.value)}
            className="w-full rounded-lg border border-gray-200 bg-white py-2 pr-3 pl-9 text-[13px] outline-none transition focus:border-[#027D3F] focus:ring-1 focus:ring-[#027D3F]"
          />
        </div>
        <select
          aria-label="Sort"
          value={sort}
          onChange={(e) => go({ sort: e.target.value as ListSort, page: 1 })}
          className="w-full appearance-none rounded-lg border border-gray-200 bg-white px-3.5 py-2 text-[13px] font-semibold text-gray-700 outline-none transition focus:border-[#027D3F] focus:ring-1 focus:ring-[#027D3F] sm:w-auto"
        >
          <option value="code">Branch code A–Z</option>
          <option value="newest">{tab === "done" ? "Newest reports first" : "Newest added first"}</option>
        </select>
      </div>

      {error && !data ? (
        <div className="rounded-xl border border-red-200 bg-red-50 px-5 py-6 text-center">
          <p className="text-[13px] text-red-700">Failed to load this list.</p>
          <button type="button" className={`${C.btn} mt-3`} onClick={() => refetch()}>
            Try again
          </button>
        </div>
      ) : isPending ? (
        <div className="flex flex-col gap-2">
          {Array.from({ length: 6 }, (_, i) => (
            <div key={i} className="h-16 animate-pulse rounded-xl border border-gray-100 bg-gray-50" />
          ))}
        </div>
      ) : rows.length === 0 ? (
        <p className="rounded-xl border border-dashed border-gray-200 bg-gray-50 p-8 text-center text-sm text-gray-500">
          {q ? "Nothing matches your search." : tab === "done" ? "No reports in this state yet." : "Nothing pending. Every branch in this state is done."}
        </p>
      ) : (
        <div key={tab} className={`motion-fade flex flex-col gap-4 transition-opacity ${isPlaceholderData ? "opacity-60" : ""}`} aria-busy={isPlaceholderData}>
          {tab === "done" ? (
            <div className="flex flex-col overflow-hidden rounded-xl border border-gray-200 bg-white">
              {(rows as SurveyRecord[]).map((record, i) => (
                <RecordCard key={record.id} record={record} index={i} />
              ))}
            </div>
          ) : (
            <PendingTable rows={rows as ListRow[]} start={start} installation={type === "installation"} />
          )}
          <Pagination
            currentPage={page}
            totalPages={totalPages}
            pageStart={start + 1}
            pageEnd={start + rows.length}
            totalRecords={total}
            onPrevious={() => go({ page: page - 1 })}
            onNext={() => go({ page: page + 1 })}
          />
        </div>
      )}
    </div>
  )
}

function PendingTable({ rows, start, installation }: { rows: ListRow[]; start: number; installation: boolean }) {
  return (
    <div className="overflow-x-auto rounded-xl border border-gray-200 bg-white p-4 sm:p-5">
      <table className="w-full text-left text-[13px]">
        <thead className="border-b border-gray-200 text-gray-500">
          <tr className="[&>th]:px-3 [&>th]:py-2.5 [&>th]:font-semibold [&>th]:whitespace-nowrap">
            <th className="text-right">S.No</th>
            <th>Branch code</th>
            <th>Branch address</th>
            <th>District</th>
            <th>Zone</th>
            {installation && (
              <>
                <th>PO no</th>
                <th>PO date</th>
              </>
            )}
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-100 text-gray-700">
          {rows.map((row, i) => (
            <tr key={row.id} className="align-top [&>td]:px-3 [&>td]:py-2.5">
              <td className="text-right text-gray-500 tabular-nums">{start + i + 1}</td>
              <td className="font-semibold whitespace-nowrap text-gray-900">{row.code}</td>
              <td className="min-w-[260px]">{row.address || "—"}</td>
              <td className="whitespace-nowrap">{row.district || "—"}</td>
              <td className="whitespace-nowrap">{row.zone || "—"}</td>
              {installation && (
                <>
                  <td className="whitespace-nowrap">{row.po_no || "—"}</td>
                  <td className="whitespace-nowrap">{formatDate(row.po_date)}</td>
                </>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
