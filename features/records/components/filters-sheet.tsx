"use client"

import { memo } from "react"
import { FiRefreshCw } from "react-icons/fi"
import { Sheet, SheetClose, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet"
import { Filters, StatusFilter } from "@/features/records/types"

type FieldsProps = {
  filters: Filters
  setFilter: <K extends keyof Filters>(key: K, value: Filters[K]) => void
  states: string[]
  districts: string[]
  zones: string[]
  years: string[]
}

/** Filters as a column beside the records, from tablet width; phones open FiltersSheet instead. */
/** Memoized: it holds long option lists and need not re-render on every search keystroke. */
export const FiltersSidebar = memo(function FiltersSidebar({ clearFilters, ...fields }: FieldsProps & { clearFilters: () => void }) {
  return (
    <aside
      aria-label="Filters"
      className="flex flex-col overflow-hidden rounded-xl border border-gray-200 bg-white md:sticky md:top-6 md:max-h-[calc(100dvh-3rem)]"
    >
      <div className="flex shrink-0 items-center justify-between border-b border-gray-100 px-5 py-4">
        <div>
          <h2 className="text-fluid-base font-bold text-gray-900">Filters</h2>
          <p className="text-fluid-xs text-gray-400">Applied instantly</p>
        </div>
      </div>
      <div className="flex flex-1 flex-col gap-6 overflow-y-auto px-5 py-5">
        <FilterFields {...fields} />
      </div>
      <div className="shrink-0 border-t border-gray-100 p-5">
        <ClearFiltersButton onClick={clearFilters} />
      </div>
    </aside>
  )
})

/** Phones: the same filters in a sheet from the bottom, opened by the toolbar's Filters button. */
export function FiltersSheet({
  open,
  onOpenChange,
  clearFilters,
  totalCount,
  ...fields
}: FieldsProps & { open: boolean; onOpenChange: (open: boolean) => void; clearFilters: () => void; totalCount: number }) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="bottom" className="max-h-[85dvh] gap-0 rounded-t-2xl p-0 pb-[env(safe-area-inset-bottom)]">
        <div className="shrink-0 border-b border-gray-100 px-5 py-4 pr-12">
          <SheetTitle className="text-fluid-base font-bold text-gray-900">Filters</SheetTitle>
          <SheetDescription className="text-fluid-xs text-gray-400">Applied instantly</SheetDescription>
        </div>
        <div className="flex min-h-0 flex-1 flex-col gap-6 overflow-y-auto px-5 py-5">
          <FilterFields {...fields} />
        </div>
        <div className="grid shrink-0 grid-cols-2 gap-3 border-t border-gray-100 p-4">
          <ClearFiltersButton onClick={clearFilters} />
          <SheetClose className="rounded-lg bg-[#027D3F] py-2.5 text-sm font-semibold text-white outline-none hover:bg-[#02612f] focus-visible:ring-2 focus-visible:ring-[#027D3F] focus-visible:ring-offset-2">
            Show {totalCount.toLocaleString("en-IN")} records
          </SheetClose>
        </div>
      </SheetContent>
    </Sheet>
  )
}

function ClearFiltersButton({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-gray-200 bg-white py-2.5 text-sm font-semibold text-gray-700 transition hover:bg-gray-50 hover:text-gray-900 outline-none focus-visible:ring-2 focus-visible:ring-[#027D3F]"
    >
      <FiRefreshCw size={14} />
      Clear all filters
    </button>
  )
}

function FilterFields({ filters, setFilter, states, districts, zones, years }: FieldsProps) {
  return (
    <>
      {/* Status */}
      <div className="flex flex-col gap-2">
        <label className="text-sm font-semibold text-gray-700">Status</label>
        <div className="grid grid-cols-3 gap-2">
          {(["All", "Pass", "Flagged"] as StatusFilter[]).map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setFilter("status", s)}
              className={`rounded-lg border py-2 text-sm font-semibold transition outline-none focus-visible:ring-2 focus-visible:ring-[#027D3F]
                ${filters.status === s
                  ? "border-gray-900 bg-gray-900 text-white"
                  : "border-gray-200 bg-white text-gray-600 hover:border-gray-300 hover:text-gray-900 hover:bg-gray-50"
                }`}
            >
              {s === "Flagged" ? "Flag" : s}
            </button>
          ))}
        </div>
      </div>

      {/* Financial Year */}
      <div className="flex flex-col gap-2">
        <label className="text-sm font-semibold text-gray-700">Financial Year</label>
        <select
          value={filters.year}
          onChange={(e) => setFilter("year", e.target.value)}
          className="w-full appearance-none rounded-lg border border-gray-200 bg-gray-50 px-3 py-2.5 text-sm text-gray-800 outline-none focus:border-[#027D3F] focus:bg-white focus:ring-1 focus:ring-[#027D3F]"
        >
          <option value="">All financial years</option>
          {years.map((y) => (
            <option key={y} value={y}>{y}</option>
          ))}
        </select>
      </div>

      {/* State */}
      <div className="flex flex-col gap-2">
        <label className="text-sm font-semibold text-gray-700">State</label>
        <select
          value={filters.state}
          onChange={(e) => setFilter("state", e.target.value)}
          className="w-full appearance-none rounded-lg border border-gray-200 bg-gray-50 px-3 py-2.5 text-sm text-gray-800 outline-none focus:border-[#027D3F] focus:bg-white focus:ring-1 focus:ring-[#027D3F]"
        >
          <option value="">All states</option>
          {states.map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>
      </div>

      {/* District */}
      <div className="flex flex-col gap-2">
        <label className="text-sm font-semibold text-gray-700">District</label>
        <select
          value={filters.district}
          onChange={(e) => setFilter("district", e.target.value)}
          className="w-full appearance-none rounded-lg border border-gray-200 bg-gray-50 px-3 py-2.5 text-sm text-gray-800 outline-none focus:border-[#027D3F] focus:bg-white focus:ring-1 focus:ring-[#027D3F]"
        >
          <option value="">All districts</option>
          {districts.map((d) => (
            <option key={d} value={d}>{d}</option>
          ))}
        </select>
      </div>

      {/* Zone */}
      <div className="flex flex-col gap-2">
        <label className="text-sm font-semibold text-gray-700">Zone</label>
        <select
          value={filters.zone}
          onChange={(e) => setFilter("zone", e.target.value)}
          className="w-full appearance-none rounded-lg border border-gray-200 bg-gray-50 px-3 py-2.5 text-sm text-gray-800 outline-none focus:border-[#027D3F] focus:bg-white focus:ring-1 focus:ring-[#027D3F]"
        >
          <option value="">All zones</option>
          {zones.map((z) => (
            <option key={z} value={z}>{z}</option>
          ))}
        </select>
      </div>

      {/* Date range */}
      <div className="flex flex-col gap-2">
        <label className="text-sm font-semibold text-gray-700">Visit date</label>
        <div className="grid grid-cols-2 gap-3">
          <div className="flex flex-col gap-1.5">
            <span className="text-xs text-gray-500">From</span>
            <input
              value={filters.dateFrom}
              onChange={(e) => setFilter("dateFrom", e.target.value)}
              type="date"
              className="w-full rounded-lg border border-gray-200 bg-gray-50 px-2 py-2 text-sm text-gray-800 outline-none focus:border-[#027D3F] focus:bg-white focus:ring-1 focus:ring-[#027D3F]"
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <span className="text-xs text-gray-500">To</span>
            <input
              value={filters.dateTo}
              onChange={(e) => setFilter("dateTo", e.target.value)}
              type="date"
              className="w-full rounded-lg border border-gray-200 bg-gray-50 px-2 py-2 text-sm text-gray-800 outline-none focus:border-[#027D3F] focus:bg-white focus:ring-1 focus:ring-[#027D3F]"
            />
          </div>
        </div>
      </div>

      {/* PN Reading range */}
      <div className="flex flex-col gap-2">
        <label className="text-sm font-semibold text-gray-700">PN Reading (EP-1)</label>
        <div className="grid grid-cols-2 gap-3">
          <div className="flex flex-col gap-1.5">
            <span className="text-xs text-gray-500">Min</span>
            <input
              value={filters.pnMin}
              onChange={(e) => setFilter("pnMin", e.target.value)}
              type="number"
              step="0.01"
              placeholder="Min"
              className="w-full rounded-lg border border-gray-200 bg-gray-50 px-2 py-2 text-sm text-gray-800 outline-none focus:border-[#027D3F] focus:bg-white focus:ring-1 focus:ring-[#027D3F]"
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <span className="text-xs text-gray-500">Max</span>
            <input
              value={filters.pnMax}
              onChange={(e) => setFilter("pnMax", e.target.value)}
              type="number"
              step="0.01"
              placeholder="Max"
              className="w-full rounded-lg border border-gray-200 bg-gray-50 px-2 py-2 text-sm text-gray-800 outline-none focus:border-[#027D3F] focus:bg-white focus:ring-1 focus:ring-[#027D3F]"
            />
          </div>
        </div>
      </div>

      {/* PE Reading range */}
      <div className="flex flex-col gap-2">
        <label className="text-sm font-semibold text-gray-700">PE Reading (EP-2)</label>
        <div className="grid grid-cols-2 gap-3">
          <div className="flex flex-col gap-1.5">
            <span className="text-xs text-gray-500">Min</span>
            <input
              value={filters.peMin}
              onChange={(e) => setFilter("peMin", e.target.value)}
              type="number"
              step="0.01"
              placeholder="Min"
              className="w-full rounded-lg border border-gray-200 bg-gray-50 px-2 py-2 text-sm text-gray-800 outline-none focus:border-[#027D3F] focus:bg-white focus:ring-1 focus:ring-[#027D3F]"
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <span className="text-xs text-gray-500">Max</span>
            <input
              value={filters.peMax}
              onChange={(e) => setFilter("peMax", e.target.value)}
              type="number"
              step="0.01"
              placeholder="Max"
              className="w-full rounded-lg border border-gray-200 bg-gray-50 px-2 py-2 text-sm text-gray-800 outline-none focus:border-[#027D3F] focus:bg-white focus:ring-1 focus:ring-[#027D3F]"
            />
          </div>
        </div>
      </div>
    </>
  )
}
