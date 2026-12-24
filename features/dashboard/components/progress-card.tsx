"use client"

import Link from "next/link"
import { FiChevronRight } from "react-icons/fi"
import { formatDate, REPORT_TYPE_LABELS, ReportType } from "@/features/records/types"
import { useProgressCounts, usePurchaseOrders } from "@/features/dashboard/hooks"

function PurchaseOrderLine() {
  const { data: orders } = usePurchaseOrders()
  if (!orders) return null

  return (
    <div className="flex flex-wrap gap-x-5 gap-y-1 border-t border-gray-100 pt-4 text-[13px] text-gray-500">
      <span>
        PO no: <span className="font-semibold text-gray-900">{orders[0]?.po_no ?? "—"}</span>
      </span>
      <span>
        PO date: <span className="font-semibold text-gray-900">{formatDate(orders[0]?.po_date ?? null)}</span>
      </span>
      {orders.length > 1 && <span>+{orders.length - 1} more</span>}
    </div>
  )
}

export function ProgressCard({ type, year }: { type: ReportType; year?: string }) {
  const { data, isError } = useProgressCounts(type, year)

  if (isError) {
    return (
      <div className="rounded-xl border border-red-200 bg-red-50 p-5 text-[13px] text-red-700">
        Failed to load {REPORT_TYPE_LABELS[type]}. Please refresh the page.
      </div>
    )
  }
  if (!data) return <div className="h-[190px] animate-pulse rounded-xl border border-gray-100 bg-gray-50" />

  const percent = data.total > 0 ? Math.min(100, (data.done / data.total) * 100) : 0

  return (
    <Link
      href={`/dashboard/overview/${type}?year=${year}`}
      className="group flex flex-col gap-5 rounded-xl border border-gray-200 bg-white p-5 outline-none transition-colors hover:border-[#027D3F] focus-visible:ring-2 focus-visible:ring-[#027D3F] sm:p-6"
    >
      <div className="flex items-center justify-between">
        <h2 className="text-base font-semibold text-gray-900">{REPORT_TYPE_LABELS[type]}</h2>
        <FiChevronRight size={18} className="text-gray-400 transition-colors group-hover:text-[#027D3F]" />
      </div>

      <div className="flex flex-col gap-3">
        <div className="flex items-baseline justify-between gap-3">
          <p className="text-4xl font-bold tracking-tight text-gray-900">
            {data.done}
            <span className="text-xl font-semibold text-gray-400"> / {data.total}</span>
          </p>
          <span className="text-sm font-semibold text-gray-600">{percent.toFixed(1)}%</span>
        </div>
        <div className="h-2 overflow-hidden rounded-full bg-[#027D3F]/10">
          <div className="h-full rounded-full bg-[#027D3F]" style={{ width: `${percent}%` }} />
        </div>
      </div>

      <div className="flex justify-between gap-3 text-[13px] text-gray-500">
        {data.total === 0 ? (
          <span>No branches added yet</span>
        ) : (
          <>
            <span>
              <span className="font-semibold text-gray-900">{data.pending}</span> pending
            </span>
            <span>
              <span className="font-semibold text-gray-900">{data.today}</span> uploaded today
            </span>
          </>
        )}
      </div>

      {type === "installation" && <PurchaseOrderLine />}
    </Link>
  )
}
