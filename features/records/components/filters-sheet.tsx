"use client"

import { useEffect, useState, useRef } from "react"
import { motion, AnimatePresence } from "framer-motion"
import { FiX, FiRefreshCw, FiSidebar } from "react-icons/fi"
import { Filters, StatusFilter } from "@/features/records/types"

interface FiltersSheetProps {
  isOpen: boolean
  onClose: () => void
  filters: Filters
  setFilter: <K extends keyof Filters>(key: K, value: Filters[K]) => void
  clearFilters: () => void
  states: string[]
  districts: string[]
  zones: string[]
  years: string[]
}

export function FiltersSheet({
  isOpen,
  onClose,
  filters,
  setFilter,
  clearFilters,
  states,
  districts,
  zones,
  years,
}: FiltersSheetProps) {
  const sheetRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = "hidden"
    } else {
      document.body.style.overflow = ""
    }
    return () => {
      document.body.style.overflow = ""
    }
  }, [isOpen])

  // Focus trapping and Escape key
  useEffect(() => {
    if (!isOpen) return

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose()
    }

    document.addEventListener("keydown", handleKeyDown)
    return () => document.removeEventListener("keydown", handleKeyDown)
  }, [isOpen, onClose])

  if (!isOpen) return null

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex flex-col justify-end sm:flex-row sm:justify-end">
        {/* Backdrop */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1, transition: { duration: 0.18 } }}
          exit={{ opacity: 0, transition: { duration: 0.12 } }}
          className="absolute inset-0 bg-black/20 backdrop-blur-[2px]"
          onClick={onClose}
          aria-hidden="true"
        />

        {/* Sheet / Drawer */}
        <motion.div
          ref={sheetRef}
          role="dialog"
          aria-modal="true"
          aria-label="More filters"
          initial={{ y: "100%", x: 0 }}
          animate={{ y: 0, x: 0, transition: { type: "tween", ease: "easeOut", duration: 0.18 } }}
          exit={{ y: "100%", x: 0, transition: { type: "tween", ease: "easeIn", duration: 0.12 } }}
          className="relative flex w-full flex-col bg-white border-l border-gray-200 rounded-t-3xl sm:rounded-t-none sm:rounded-l-2xl sm:w-[400px] sm:h-full overflow-hidden"
          style={{ 
            maxHeight: typeof window !== 'undefined' && window.innerWidth >= 640 ? "100dvh" : "85dvh",
            paddingBottom: "env(safe-area-inset-bottom)" 
          }}
          drag={typeof window !== 'undefined' && window.innerWidth >= 640 ? false : "y"}
          dragConstraints={{ top: 0 }}
          dragElastic={0.2}
          onDragEnd={(_, info) => {
            if (info.offset.y > 100 || info.velocity.y > 500) {
              onClose()
            }
          }}
        >
          {/* Drag Handle (Mobile only) */}
          <div className="flex w-full items-center justify-center pt-3 pb-2 touch-pan-y sm:hidden">
            <div className="h-1.5 w-12 rounded-full bg-gray-200" />
          </div>

          <div className="flex items-center justify-between px-5 pb-4 sm:pt-6 border-b border-gray-100 shrink-0">
            <div>
              <h2 className="text-fluid-base font-bold text-gray-900">More Filters</h2>
              <p className="text-fluid-xs text-gray-400">Applied instantly</p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="rounded-full bg-gray-100 p-2 text-gray-500 hover:bg-gray-200 outline-none focus-visible:ring-2 focus-visible:ring-[#027D3F]"
            >
              <FiX size={16} />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto px-5 py-5 flex flex-col gap-6">
            <FilterFields filters={filters} setFilter={setFilter} states={states} districts={districts} zones={zones} years={years} />
          </div>

          <div className="border-t border-gray-100 bg-white p-5 shrink-0">
            <ClearFiltersButton onClick={clearFilters} />
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  )
}

type FieldsProps = Pick<FiltersSheetProps, "filters" | "setFilter" | "states" | "districts" | "zones" | "years">

/** Filters as a column beside the records, for wide screens; narrower screens use FiltersSheet. */
export function FiltersSidebar({ onCollapse, clearFilters, ...fields }: FieldsProps & { onCollapse: () => void; clearFilters: () => void }) {
  return (
    <aside
      aria-label="Filters"
      className="sticky top-6 flex max-h-[calc(100dvh-3rem)] flex-col overflow-hidden rounded-xl border border-gray-200 bg-white"
    >
      <div className="flex shrink-0 items-center justify-between border-b border-gray-100 px-5 py-4">
        <div>
          <h2 className="text-fluid-base font-bold text-gray-900">Filters</h2>
          <p className="text-fluid-xs text-gray-400">Applied instantly</p>
        </div>
        <button
          type="button"
          onClick={onCollapse}
          aria-label="Hide filters"
          title="Hide filters"
          className="rounded-lg p-2 text-gray-500 outline-none hover:bg-gray-100 hover:text-gray-700 focus-visible:ring-2 focus-visible:ring-[#027D3F]"
        >
          <FiSidebar size={16} />
        </button>
      </div>
      <div className="flex flex-1 flex-col gap-6 overflow-y-auto px-5 py-5">
        <FilterFields {...fields} />
      </div>
      <div className="shrink-0 border-t border-gray-100 p-5">
        <ClearFiltersButton onClick={clearFilters} />
      </div>
    </aside>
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
