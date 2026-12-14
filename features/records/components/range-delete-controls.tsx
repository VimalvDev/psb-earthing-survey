"use client"

import { useEffect, useMemo, useState } from "react"
import {
  FiAlertTriangle,
  FiCalendar,
  FiCheck,
  FiCheckSquare,
  FiEye,
  FiHash,
  FiLayers,
  FiLoader,
  FiShield,
  FiTrash2,
  FiX,
} from "react-icons/fi"
import {
  CATEGORY_LABELS,
  Filters,
  SurveyRecord,
  formatDateTimeShort,
} from "@/features/records/types"
import { RangeSelectMode } from "@/features/records/query"

interface RangeSelectorPanelProps {
  filters: Filters
  years: string[]
  totalMatchingCount: number
  selectedRecords: SurveyRecord[]
  currentPageRecords: SurveyRecord[]
  selectedIdSet: Set<string>
  showSelectedOnly: boolean
  isFetchingRange: boolean
  rangeError: string
  includeAllCategories: boolean
  onChangeIncludeAllCategories: (v: boolean) => void
  onChangeYear: (year: string) => void
  onSelectRange: (params: {
    mode: RangeSelectMode
    latestCount?: number
    rangeFrom?: number
    rangeTo?: number
    createdFrom?: string
    createdTo?: string
  }) => void
  onTogglePageSelection: () => void
  onToggleShowSelectedOnly: () => void
  onClearSelection: () => void
  onOpenDeleteModal: () => void
  onExitSelectionMode: () => void
}

export function RangeSelectorPanel({
  filters,
  years,
  totalMatchingCount,
  selectedRecords,
  currentPageRecords,
  selectedIdSet,
  showSelectedOnly,
  isFetchingRange,
  rangeError,
  includeAllCategories,
  onChangeIncludeAllCategories,
  onChangeYear,
  onSelectRange,
  onTogglePageSelection,
  onToggleShowSelectedOnly,
  onClearSelection,
  onOpenDeleteModal,
  onExitSelectionMode,
}: RangeSelectorPanelProps) {
  const [mode, setMode] = useState<RangeSelectMode>("latest")
  const [latestCountInput, setLatestCountInput] = useState("500")
  const [rangeFromInput, setRangeFromInput] = useState("1")
  const [rangeToInput, setRangeToInput] = useState("500")
  const [createdFromInput, setCreatedFromInput] = useState(filters.createdFrom)
  const [createdToInput, setCreatedToInput] = useState(filters.createdTo)

  useEffect(() => {
    setCreatedFromInput(filters.createdFrom)
    setCreatedToInput(filters.createdTo)
  }, [filters.createdFrom, filters.createdTo])

  const selectedCount = selectedRecords.length

  const fyBreakdown = useMemo(() => {
    const map = new Map<string, number>()
    for (const r of selectedRecords) {
      const fy = r.financial_year || "Unknown"
      map.set(fy, (map.get(fy) ?? 0) + 1)
    }
    return Array.from(map.entries()).sort((a, b) => b[0].localeCompare(a[0]))
  }, [selectedRecords])

  const createdSpan = useMemo(() => {
    if (selectedRecords.length === 0) return null
    let newest = selectedRecords[0].created_at
    let oldest = selectedRecords[0].created_at
    for (const r of selectedRecords) {
      if (r.created_at > newest) newest = r.created_at
      if (r.created_at < oldest) oldest = r.created_at
    }
    return { newest, oldest }
  }, [selectedRecords])

  const allOnPageSelected =
    currentPageRecords.length > 0 &&
    currentPageRecords.every((r) => selectedIdSet.has(r.id))

  const parsedLatestCount = Math.max(1, parseInt(latestCountInput || "0", 10) || 0)
  const parsedFrom = Math.max(1, parseInt(rangeFromInput || "1", 10) || 1)
  const parsedTo = Math.max(parsedFrom, parseInt(rangeToInput || String(parsedFrom), 10) || parsedFrom)

  return (
    <div className="rounded-xl border border-[#B9DEC8] bg-white overflow-hidden">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-100 bg-[#FAF6EE] px-4 py-3">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-[#E8F5EE] border border-[#B9DEC8] flex items-center justify-center text-[#027D3F] shrink-0">
            <FiTrash2 size={15} />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-[13px] font-bold text-gray-900">
                Delete Reports in Range
              </h2>
              <span className="inline-flex items-center gap-1 rounded bg-[#027D3F]/10 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#027D3F]">
                <FiShield size={10} />
                Admin only
              </span>
            </div>
            <p className="text-[11px] text-gray-500">
              Select by latest created, position range, or upload timestamp (`created_at`) and financial year.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onExitSelectionMode}
          className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-xs font-semibold text-gray-600 transition hover:bg-gray-50 hover:text-gray-900"
        >
          <FiX size={14} />
          Exit selection
        </button>
      </div>

      {/* Scope Row (Financial Year + Category Scope + Mode Tabs) */}
      <div className="p-4 flex flex-col gap-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {/* Financial Year */}
          <div className="flex flex-col gap-1">
            <label className="text-[11px] font-semibold uppercase tracking-wider text-gray-500">
              Financial Year (`financial_year`)
            </label>
            <select
              value={filters.year}
              onChange={(e) => onChangeYear(e.target.value)}
              className="w-full rounded-lg border border-gray-200 bg-gray-50 px-3 py-2 text-[13px] font-semibold text-gray-800 outline-none transition focus:border-[#027D3F] focus:bg-white focus:ring-1 focus:ring-[#027D3F]"
            >
              <option value="">All financial years</option>
              {years.map((y) => (
                <option key={y} value={y}>
                  FY {y}
                </option>
              ))}
            </select>
          </div>

          {/* Category Scope */}
          <div className="flex flex-col gap-1">
            <label className="text-[11px] font-semibold uppercase tracking-wider text-gray-500">
              Branch Category Scope
            </label>
            <select
              value={includeAllCategories ? "all" : "current"}
              onChange={(e) => onChangeIncludeAllCategories(e.target.value === "all")}
              className="w-full rounded-lg border border-gray-200 bg-gray-50 px-3 py-2 text-[13px] font-semibold text-gray-800 outline-none transition focus:border-[#027D3F] focus:bg-white focus:ring-1 focus:ring-[#027D3F]"
            >
              <option value="current">
                Current tab ({CATEGORY_LABELS[filters.category]})
              </option>
              <option value="all">All categories (Existing/AMC + New Data)</option>
            </select>
          </div>

          {/* Selection Mode Tabs */}
          <div className="flex flex-col gap-1 sm:col-span-2 lg:col-span-1">
            <label className="text-[11px] font-semibold uppercase tracking-wider text-gray-500">
              Selection Method
            </label>
            <div className="grid grid-cols-3 gap-1 rounded-lg border border-gray-200 bg-gray-50 p-1">
              {[
                { id: "latest" as const, label: "Latest N", icon: FiLayers },
                { id: "position" as const, label: "# Range", icon: FiHash },
                { id: "created_at" as const, label: "Created At", icon: FiCalendar },
              ].map((tab) => {
                const Icon = tab.icon
                const active = mode === tab.id
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setMode(tab.id)}
                    className={`inline-flex items-center justify-center gap-1 rounded-md px-2 py-1.5 text-xs font-semibold transition ${
                      active
                        ? "bg-white text-[#027D3F] shadow-xs border border-gray-200/80"
                        : "text-gray-500 hover:text-gray-800"
                    }`}
                  >
                    <Icon size={12} />
                    <span>{tab.label}</span>
                  </button>
                )
              })}
            </div>
          </div>
        </div>

        {!filters.year && (
          <div className="flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
            <FiAlertTriangle size={14} className="shrink-0 text-amber-600" />
            <span>
              No Financial Year selected — range will match across{" "}
              <strong>all financial years</strong>. Pick a specific year (like{" "}
              <strong>FY 2025-26</strong>) if you want to leave other years untouched.
            </span>
          </div>
        )}

        {/* Mode-specific controls */}
        {mode === "latest" && (
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 rounded-lg border border-gray-100 bg-gray-50/70 p-3">
            <div className="flex flex-col gap-2 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <label className="text-xs font-semibold text-gray-700">
                  Select newest
                </label>
                <input
                  type="number"
                  min={1}
                  max={10000}
                  value={latestCountInput}
                  onChange={(e) => setLatestCountInput(e.target.value)}
                  className="w-28 rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-sm font-bold text-gray-900 outline-none focus:border-[#027D3F] focus:ring-1 focus:ring-[#027D3F]"
                />
                <span className="text-xs text-gray-500">
                  reports ordered by <code className="font-mono text-[11px] bg-white px-1 py-0.5 rounded border border-gray-200">created_at</code> (newest first)
                  {filters.year ? ` in FY ${filters.year}` : ""}.
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] text-gray-400 mr-1">Quick pick:</span>
                {[10, 50, 100, 250, 500].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setLatestCountInput(String(preset))}
                    className={`rounded-md border px-2 py-0.5 text-xs font-semibold transition ${
                      latestCountInput === String(preset)
                        ? "border-[#027D3F] bg-[#E8F5EE] text-[#027D3F]"
                        : "border-gray-200 bg-white text-gray-600 hover:border-gray-300"
                    }`}
                  >
                    {preset}
                  </button>
                ))}
              </div>
            </div>

            <button
              type="button"
              disabled={isFetchingRange || parsedLatestCount < 1}
              onClick={() =>
                onSelectRange({
                  mode: "latest",
                  latestCount: parsedLatestCount,
                })
              }
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#027D3F] px-4 py-2 text-[13px] font-semibold text-white transition hover:bg-[#02612f] disabled:opacity-50 shrink-0"
            >
              {isFetchingRange ? (
                <>
                  <FiLoader size={14} className="animate-spin" />
                  Selecting…
                </>
              ) : (
                <>
                  <FiCheckSquare size={14} />
                  Select Latest {parsedLatestCount}
                </>
              )}
            </button>
          </div>
        )}

        {mode === "position" && (
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 rounded-lg border border-gray-100 bg-gray-50/70 p-3">
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex flex-col gap-1">
                <label className="text-[11px] font-semibold text-gray-500">
                  From position #
                </label>
                <input
                  type="number"
                  min={1}
                  max={100000}
                  value={rangeFromInput}
                  onChange={(e) => setRangeFromInput(e.target.value)}
                  className="w-28 rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-sm font-bold text-gray-900 outline-none focus:border-[#027D3F] focus:ring-1 focus:ring-[#027D3F]"
                />
              </div>
              <div className="flex flex-col gap-1">
                <label className="text-[11px] font-semibold text-gray-500">
                  To position #
                </label>
                <input
                  type="number"
                  min={1}
                  max={100000}
                  value={rangeToInput}
                  onChange={(e) => setRangeToInput(e.target.value)}
                  className="w-28 rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-sm font-bold text-gray-900 outline-none focus:border-[#027D3F] focus:ring-1 focus:ring-[#027D3F]"
                />
              </div>
              <p className="text-xs text-gray-500 self-end pb-1.5">
                Selects{" "}
                <strong>{parsedTo - parsedFrom + 1}</strong>{" "}
                records in current sort order ({filters.sortBy === "newest" ? "Newest first" : filters.sortBy === "oldest" ? "Oldest first" : "Branch Code A–Z"}).
              </p>
            </div>

            <button
              type="button"
              disabled={isFetchingRange}
              onClick={() =>
                onSelectRange({
                  mode: "position",
                  rangeFrom: parsedFrom,
                  rangeTo: parsedTo,
                })
              }
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#027D3F] px-4 py-2 text-[13px] font-semibold text-white transition hover:bg-[#02612f] disabled:opacity-50 shrink-0"
            >
              {isFetchingRange ? (
                <>
                  <FiLoader size={14} className="animate-spin" />
                  Selecting…
                </>
              ) : (
                <>
                  <FiCheckSquare size={14} />
                  Select #{parsedFrom}–#{parsedTo}
                </>
              )}
            </button>
          </div>
        )}

        {mode === "created_at" && (
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 rounded-lg border border-gray-100 bg-gray-50/70 p-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 flex-1">
              <div className="flex flex-col gap-1">
                <label className="text-[11px] font-semibold text-gray-500">
                  Uploaded From (`created_at`)
                </label>
                <input
                  type="datetime-local"
                  value={createdFromInput}
                  onChange={(e) => setCreatedFromInput(e.target.value)}
                  className="w-full rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-sm text-gray-800 outline-none focus:border-[#027D3F] focus:ring-1 focus:ring-[#027D3F]"
                />
              </div>
              <div className="flex flex-col gap-1">
                <label className="text-[11px] font-semibold text-gray-500">
                  Uploaded To (`created_at`)
                </label>
                <input
                  type="datetime-local"
                  value={createdToInput}
                  onChange={(e) => setCreatedToInput(e.target.value)}
                  className="w-full rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-sm text-gray-800 outline-none focus:border-[#027D3F] focus:ring-1 focus:ring-[#027D3F]"
                />
              </div>
            </div>

            <button
              type="button"
              disabled={isFetchingRange || (!createdFromInput && !createdToInput)}
              onClick={() =>
                onSelectRange({
                  mode: "created_at",
                  createdFrom: createdFromInput,
                  createdTo: createdToInput,
                })
              }
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#027D3F] px-4 py-2 text-[13px] font-semibold text-white transition hover:bg-[#02612f] disabled:opacity-50 shrink-0"
            >
              {isFetchingRange ? (
                <>
                  <FiLoader size={14} className="animate-spin" />
                  Selecting…
                </>
              ) : (
                <>
                  <FiCheckSquare size={14} />
                  Apply & Select Range
                </>
              )}
            </button>
          </div>
        )}

        {rangeError && (
          <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
            {rangeError}
          </div>
        )}

        {/* Active Selection Summary Bar */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-t border-gray-100 pt-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-lg bg-gray-900 px-2.5 py-1 text-xs font-bold text-white">
              {selectedCount} selected
              {!includeAllCategories && totalMatchingCount > 0 && (
                <span className="font-normal text-white/70">
                  / {totalMatchingCount}
                </span>
              )}
            </span>

            {fyBreakdown.map(([fy, cnt]) => (
              <span
                key={fy}
                className="inline-flex items-center rounded-md border border-[#B9DEC8] bg-[#E8F5EE] px-2 py-0.5 text-[11px] font-semibold text-[#027D3F]"
              >
                FY {fy}: {cnt}
              </span>
            ))}

            {createdSpan && (
              <span className="text-[11px] text-gray-500">
                Uploaded: <strong>{formatDateTimeShort(createdSpan.oldest)}</strong> →{" "}
                <strong>{formatDateTimeShort(createdSpan.newest)}</strong>
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {currentPageRecords.length > 0 && !showSelectedOnly && (
              <button
                type="button"
                onClick={onTogglePageSelection}
                className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-gray-700 transition hover:bg-gray-50"
              >
                <FiCheck size={12} />
                {allOnPageSelected
                  ? `Deselect page (${currentPageRecords.length})`
                  : `Select page (${currentPageRecords.length})`}
              </button>
            )}

            {selectedCount > 0 && (
              <>
                <button
                  type="button"
                  onClick={onToggleShowSelectedOnly}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition ${
                    showSelectedOnly
                      ? "border-[#027D3F] bg-[#E8F5EE] text-[#027D3F]"
                      : "border-gray-200 bg-white text-gray-700 hover:bg-gray-50"
                  }`}
                >
                  <FiEye size={12} />
                  {showSelectedOnly
                    ? `Showing selected (${selectedCount})`
                    : `Show selected only (${selectedCount})`}
                </button>

                <button
                  type="button"
                  onClick={onClearSelection}
                  className="inline-flex items-center gap-1 rounded-lg border border-gray-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-gray-600 transition hover:bg-gray-50"
                >
                  Clear
                </button>
              </>
            )}

            <button
              type="button"
              disabled={selectedCount === 0}
              onClick={onOpenDeleteModal}
              className="inline-flex items-center gap-1.5 rounded-lg bg-red-600 px-3.5 py-1.5 text-xs font-bold text-white transition hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <FiTrash2 size={13} />
              Delete {selectedCount > 0 ? `${selectedCount} Selected` : "Selected"}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

interface BulkDeleteConfirmModalProps {
  isOpen: boolean
  selectedRecords: SurveyRecord[]
  isDeleting: boolean
  progress: { deleted: number; total: number } | null
  error: string
  onClose: () => void
  onConfirmDelete: () => void
}

export function BulkDeleteConfirmModal({
  isOpen,
  selectedRecords,
  isDeleting,
  progress,
  error,
  onClose,
  onConfirmDelete,
}: BulkDeleteConfirmModalProps) {
  const [confirmText, setConfirmText] = useState("")

  useEffect(() => {
    if (isOpen) setConfirmText("")
  }, [isOpen])

  const fySummary = useMemo(() => {
    const map = new Map<string, number>()
    for (const r of selectedRecords) {
      const fy = r.financial_year || "Unknown"
      map.set(fy, (map.get(fy) ?? 0) + 1)
    }
    return Array.from(map.entries()).sort((a, b) => b[0].localeCompare(a[0]))
  }, [selectedRecords])

  const dateSpan = useMemo(() => {
    if (selectedRecords.length === 0) return null
    let newest = selectedRecords[0].created_at
    let oldest = selectedRecords[0].created_at
    for (const r of selectedRecords) {
      if (r.created_at > newest) newest = r.created_at
      if (r.created_at < oldest) oldest = r.created_at
    }
    return { newest, oldest }
  }, [selectedRecords])

  if (!isOpen) return null

  const count = selectedRecords.length
  const canConfirm = confirmText.trim().toUpperCase() === "DELETE" && !isDeleting && count > 0
  const percent =
    progress && progress.total > 0
      ? Math.round((progress.deleted / progress.total) * 100)
      : 0

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-[2px] px-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Confirm bulk deletion"
        className="w-full max-w-lg rounded-2xl bg-white p-6 border border-gray-200 shadow-xl"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-red-50 border border-red-200 flex items-center justify-center text-red-600 shrink-0">
              <FiAlertTriangle size={20} />
            </div>
            <div>
              <h3 className="text-base font-bold text-gray-900">
                Permanently Delete {count} Report{count === 1 ? "" : "s"}?
              </h3>
              <p className="text-xs text-gray-500 mt-0.5">
                This deletes the selected survey records and their uploaded photos. This action cannot be undone.
              </p>
            </div>
          </div>

          {!isDeleting && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="rounded-lg p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-600"
            >
              <FiX size={18} />
            </button>
          )}
        </div>

        {/* Verification breakdown */}
        <div className="mt-4 rounded-xl border border-gray-200 bg-gray-50 p-3.5 flex flex-col gap-2.5 text-xs">
          <div className="flex items-center justify-between">
            <span className="text-gray-500 font-medium">Total selected:</span>
            <span className="font-bold text-gray-900">{count} reports</span>
          </div>

          <div className="flex items-start justify-between gap-2">
            <span className="text-gray-500 font-medium shrink-0">Financial years:</span>
            <div className="flex flex-wrap justify-end gap-1.5">
              {fySummary.map(([fy, fyCount]) => (
                <span
                  key={fy}
                  className="rounded border border-gray-200 bg-white px-2 py-0.5 font-semibold text-gray-800"
                >
                  FY {fy}: {fyCount}
                </span>
              ))}
            </div>
          </div>

          {dateSpan && (
            <div className="flex items-start justify-between gap-2">
              <span className="text-gray-500 font-medium shrink-0">Created range:</span>
              <span className="text-right font-medium text-gray-700">
                {formatDateTimeShort(dateSpan.oldest)} → {formatDateTimeShort(dateSpan.newest)}
              </span>
            </div>
          )}

          <div className="border-t border-gray-200 pt-2">
            <p className="text-[11px] font-semibold text-gray-500 uppercase tracking-wider mb-1">
              Sample records in selection
            </p>
            <div className="flex flex-col gap-1 max-h-28 overflow-y-auto">
              {selectedRecords.slice(0, 5).map((r, i) => (
                <div
                  key={r.id}
                  className="flex items-center justify-between text-[11px] text-gray-700"
                >
                  <span className="truncate font-medium">
                    #{i + 1} · {r.bic?.toUpperCase() ?? "—"} ({r.branch_name ?? "Unknown"})
                  </span>
                  <span className="text-gray-400 shrink-0 ml-2">
                    FY {r.financial_year ?? "—"}
                  </span>
                </div>
              ))}
              {count > 5 && (
                <p className="text-[11px] text-gray-400 font-medium">
                  …and {count - 5} more records
                </p>
              )}
            </div>
          </div>
        </div>

        {/* Progress */}
        {isDeleting && progress && (
          <div className="mt-4 flex flex-col gap-2">
            <div className="flex items-center justify-between text-xs font-semibold text-gray-700">
              <span className="flex items-center gap-1.5">
                <FiLoader size={13} className="animate-spin text-red-600" />
                Deleting {progress.deleted} of {progress.total} reports…
              </span>
              <span>{percent}%</span>
            </div>
            <div className="h-2 w-full rounded-full bg-gray-100 overflow-hidden">
              <div
                className="h-full bg-red-600 transition-all duration-200"
                style={{ width: `${percent}%` }}
              />
            </div>
          </div>
        )}

        {error && (
          <div className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 font-medium">
            {error}
          </div>
        )}

        {/* Confirmation input */}
        {!isDeleting && (
          <div className="mt-4 flex flex-col gap-1.5">
            <label className="text-xs font-semibold text-gray-700">
              Type <span className="font-mono font-bold text-red-600">DELETE</span> to confirm
            </label>
            <input
              type="text"
              value={confirmText}
              onChange={(e) => setConfirmText(e.target.value)}
              placeholder="DELETE"
              autoFocus
              className="w-full rounded-lg border border-gray-200 bg-gray-50 px-3 py-2 text-sm font-mono font-semibold text-gray-900 outline-none focus:border-red-500 focus:bg-white focus:ring-1 focus:ring-red-500"
            />
          </div>
        )}

        {/* Actions */}
        <div className="mt-5 flex items-center justify-end gap-2.5">
          <button
            type="button"
            disabled={isDeleting}
            onClick={onClose}
            className="rounded-lg border border-gray-200 bg-white px-4 py-2 text-sm font-semibold text-gray-700 transition hover:bg-gray-50 disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={!canConfirm}
            onClick={onConfirmDelete}
            className="inline-flex items-center gap-2 rounded-lg bg-red-600 px-4 py-2 text-sm font-bold text-white transition hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isDeleting ? (
              <>
                <FiLoader size={14} className="animate-spin" />
                Deleting…
              </>
            ) : (
              <>
                <FiTrash2 size={14} />
                Delete {count} Report{count === 1 ? "" : "s"}
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  )
}
