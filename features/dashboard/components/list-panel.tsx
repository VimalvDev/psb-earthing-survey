"use client"

import { RefObject, useDeferredValue, useState } from "react"
import Link from "next/link"
import { useInfiniteQuery } from "@tanstack/react-query"
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet"
import { formatDate } from "@/features/records/types"
import type { ListRow } from "@/features/dashboard/stats"
import { C } from "@/features/dashboard/components/overview-cards"

export interface PanelList {
  kind: "pending"
  state?: string
  title: string
}

// Same tags as the branch list behind the old dashboard cards
const TAG = {
  done: ["Done", "bg-[#E8F5EE] text-[#027D3F]"],
  pending: ["Pending", "bg-orange-50 text-orange-700"],
} as const

const uploaded = (iso: string) =>
  new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" })

export function ListPanel({
  list,
  type,
  year,
  returnFocus,
  onClose,
}: {
  list: PanelList | null
  type: string
  year: string
  returnFocus: RefObject<HTMLElement | null>
  onClose: () => void
}) {
  return (
    <Sheet open={!!list} onOpenChange={(open) => !open && onClose()}>
      <SheetContent side="right" finalFocus={returnFocus} className="w-full gap-0 bg-white sm:max-w-[520px] data-[side=right]:sm:max-w-[520px]">
        {list && <PanelBody key={`${list.kind}:${list.state}`} list={list} type={type} year={year} />}
      </SheetContent>
    </Sheet>
  )
}

function PanelBody({ list, type, year }: { list: PanelList; type: string; year: string }) {
  const [search, setSearch] = useState("")
  const q = useDeferredValue(search.trim())
  const isInstallation = type === "installation"

  const { data, error, fetchNextPage, hasNextPage, isFetchingNextPage, isPending, refetch } = useInfiniteQuery({
    queryKey: ["dashboard-list", type, year, list.kind, list.state, q],
    initialPageParam: 0,
    queryFn: async ({ pageParam, signal }) => {
      const params = new URLSearchParams({ type, year, list: list.kind, q, offset: String(pageParam) })
      if (list.state !== undefined) params.set("state", list.state)
      const res = await fetch(`/api/dashboard?${params}`, { signal })
      if (!res.ok) throw new Error("Could not load this list")
      return (await res.json()) as { rows: ListRow[]; total: number; next: number | null }
    },
    getNextPageParam: (last) => last.next,
  })
  const rows = data?.pages.flatMap((p) => p.rows) ?? []
  const total = data?.pages[0]?.total

  return (
    <>
      <div className="border-b border-gray-100 p-5 pr-12">
        <SheetTitle className="text-lg font-semibold text-gray-900">{list.title}</SheetTitle>
        <SheetDescription className="mt-0.5 text-[13px] text-gray-500">
          {total === undefined ? (
            <span aria-label="Loading" className="inline-block h-3.5 w-20 animate-pulse rounded bg-gray-100 align-middle" />
          ) : (
            `${total.toLocaleString("en-IN")} ${total === 1 ? "branch" : "branches"}`
          )}
        </SheetDescription>
        <input
          type="search"
          aria-label="Search this list"
          placeholder="Search code, branch or district"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="mt-3 w-full rounded-lg border border-gray-200 bg-white px-3.5 py-2 text-[13px] text-gray-900 outline-none transition placeholder:text-gray-400 focus:border-[#027D3F] focus:ring-1 focus:ring-[#027D3F]"
        />
      </div>

      <div className="flex-1 overflow-y-auto px-5">
        {error ? (
          <div className="py-10 text-center">
            <p className="text-[13px] text-red-700">Could not load this list.</p>
            <button type="button" className={`${C.btn} mt-3`} onClick={() => refetch()}>
              Try again
            </button>
          </div>
        ) : isPending ? (
          <div className="flex flex-col gap-2 py-4" aria-busy="true">
            {Array.from({ length: 8 }, (_, i) => (
              <div key={i} className="h-12 animate-pulse rounded-lg bg-gray-100" />
            ))}
          </div>
        ) : rows.length === 0 ? (
          <p className="my-6 rounded-xl border border-dashed border-gray-200 bg-gray-50 p-8 text-center text-sm text-gray-500">
            {q ? "No branches match your search." : "Nothing pending. Every branch is done."}
          </p>
        ) : (
          <ul className="divide-y divide-gray-100 text-[13px] text-gray-700">
            {rows.map((row) => {
              const [tag, tagClass] = TAG[row.status]
              const body = (
                <>
                  <div className="min-w-0">
                    <b className={`font-semibold ${row.survey_id ? "text-[#027D3F]" : "text-gray-900"}`}>{row.code}</b>
                    <small className="block truncate text-xs text-gray-500">{row.name || "Name missing"}</small>
                  </div>
                  <div className="min-w-0">
                    <span className="block truncate">{row.district || <span className="text-orange-700">District missing</span>}</span>
                    <small className="block truncate text-xs text-gray-500">{row.state}</small>
                  </div>
                  <div className="text-right">
                    <span className={`inline-block rounded-md px-2 py-0.5 text-xs font-semibold whitespace-nowrap ${tagClass}`}>{tag}</span>
                    {row.created_at && <small className="mt-0.5 block text-xs whitespace-nowrap text-gray-500">{uploaded(row.created_at)}</small>}
                  </div>
                  {isInstallation && row.po_no && (
                    <small className="col-span-3 text-xs text-gray-500">
                      PO no {row.po_no}
                      {row.po_date && `, PO date ${formatDate(row.po_date)}`}
                    </small>
                  )}
                </>
              )
              const grid = "grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 py-2.5"
              return (
                <li key={row.id}>
                  {row.survey_id ? (
                    <Link href={`/dashboard/records/${row.survey_id}`} className={`${grid} -mx-2 rounded-lg px-2 transition-colors hover:bg-gray-50 ${C.focus}`}>
                      {body}
                    </Link>
                  ) : (
                    <div className={grid}>{body}</div>
                  )}
                </li>
              )
            })}
          </ul>
        )}
        {hasNextPage && (
          <div className="py-4 text-center">
            <button type="button" className={C.btn} disabled={isFetchingNextPage} onClick={() => fetchNextPage()}>
              {isFetchingNextPage ? "Loading" : "Show 50 more"}
            </button>
          </div>
        )}
      </div>
    </>
  )
}
