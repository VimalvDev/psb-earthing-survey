"use client"

import { useEffect, useMemo, useState } from "react"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import Link from "next/link"
import {
  FiCheckCircle,
  FiClipboard,
  FiPlus,
  FiTrash2,
  FiX,
} from "react-icons/fi"
import { createClient } from "@/lib/supabase/client"
import { ALL_STATES } from "@/features/summary/states"

import { RecordCard } from "@/features/records/components/record-card"
import { Pagination } from "@/features/records/components/pagination"
import { useRecordsFilters } from "@/features/records/use-records-filters"
import { useCurrentUser } from "@/lib/hooks/use-current-user"
import { RecordsToolbar } from "@/features/records/components/records-toolbar"
import { ActiveFilterChips } from "@/features/records/components/active-filter-chips"
import { FiltersSheet, FiltersSidebar } from "@/features/records/components/filters-sheet"
import {
  RangeSelectorPanel,
  BulkDeleteConfirmModal,
} from "@/features/records/components/range-delete-controls"
import {
  applyAllowedYears,
  fetchRecordsPage,
  fetchRecordsRange,
  fetchRecordsStats,
  RangeSelectMode,
} from "@/features/records/query"
import {
  SurveyRecord,
  ReportType,
  ITEMS_PER_PAGE,
  REPORT_TYPE_LABELS,
  getActiveFilterCount,
} from "@/features/records/types"

// ── Supabase fetchers ──────────────────────────────────────────────────────

const supabase = createClient()
const DELETE_BATCH_SIZE = 50

async function fetchSurveyDetail(surveyId: string) {
  const { data, error } = await supabase
    .from("surveys")
    .select("*")
    .eq("survey_id", surveyId)
    .single()
  if (error) throw error

  let surveyor_name = data.surveyor_name || ""
  let surveyor_mobile = data.surveyor_mobile || ""

  if (!surveyor_name && data.surveyor_emp_id) {
    const { data: eng } = await supabase
      .from("engineers")
      .select("name, mobile_number")
      .eq("emp_id", data.surveyor_emp_id)
      .single()
    if (eng) {
      surveyor_name = eng.name
      surveyor_mobile = eng.mobile_number
    }
  }

  return { ...data, surveyor_name, surveyor_mobile }
}

async function fetchFilterOptions(
  allowed_years: string[] | undefined,
  category: ReportType
) {
  // Page through all rows: a single select is capped at 1000 rows by Supabase
  const data: { state: string | null; district: string | null; zone: string | null; financial_year: string | null }[] = []
  for (let from = 0; ; from += 1000) {
    let q = supabase
      .from("surveys")
      .select("state, district, zone, financial_year")
    q = q.eq("report_type", category)
    q = applyAllowedYears(q, allowed_years)
    const { data: chunk, error } = await q.order("id").range(from, from + 999)
    if (error) throw error
    data.push(...(chunk ?? []))
    if (!chunk || chunk.length < 1000) break
  }

  const allStates = ALL_STATES.map((s) => s.label).sort()

  return {
    states: allStates,
    districts: [
      ...new Set(data.map((r: any) => r.district).filter(Boolean)),
    ].sort() as string[],
    zones: [...new Set(data.map((r: any) => r.zone).filter(Boolean))].sort() as string[],
    years: [
      ...new Set(
        data.map((r: any) => r.financial_year).filter(Boolean) as string[]
      ),
    ].sort((a, b) => b.localeCompare(a)),
  }
}

// ── Skeleton ───────────────────────────────────────────────────────────────

function SkeletonCard() {
  return (
    <div className="flex gap-4 rounded-xl border border-gray-100 bg-white p-4 animate-pulse">
      <div className="w-14 h-14 shrink-0 rounded-lg bg-gray-100" />
      <div className="flex-1 flex flex-col gap-2.5">
        <div className="flex items-start justify-between gap-2">
          <div className="flex flex-col gap-1.5">
            <div className="h-4 w-48 bg-gray-100 rounded" />
            <div className="h-3 w-20 bg-gray-100 rounded" />
          </div>
          <div className="h-6 w-16 bg-gray-100 rounded-md" />
        </div>
        <div className="flex gap-4 mt-1">
          <div className="h-3 w-32 bg-gray-100 rounded" />
          <div className="h-3 w-24 bg-gray-100 rounded" />
          <div className="h-3 w-20 bg-gray-100 rounded" />
        </div>
      </div>
    </div>
  )
}

// ── Page ───────────────────────────────────────────────────────────────────

export default function RecordsPage() {
  const queryClient = useQueryClient()
  const { data: user } = useCurrentUser()
  const isVisitor = user?.role === "visitor"
  const isAdmin = user?.role === "admin"

  const {
    filters,
    localSearch,
    setFilter,
    setMultipleFilters,
    clearFilters,
    activeSecondaryCount,
    totalActiveCount,
    isPending,
  } = useRecordsFilters()

  const sortBy = filters.sortBy
  const currentPage = filters.page
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false)
  // Wide screens show the filters as a column beside the records; the button hides and shows it
  const [filtersColumnOpen, setFiltersColumnOpen] = useState(true)

  // ── Admin Bulk / Range Selection State ─────────────────────────────────
  const [selectionMode, setSelectionMode] = useState(false)
  const [selectedRecords, setSelectedRecords] = useState<SurveyRecord[]>([])
  const [showSelectedOnly, setShowSelectedOnly] = useState(false)
  const [selectedViewPage, setSelectedViewPage] = useState(1)
  const [includeAllCategories, setIncludeAllCategories] = useState(false)
  const [isFetchingRange, setIsFetchingRange] = useState(false)
  const [rangeError, setRangeError] = useState("")
  const [deleteModalOpen, setDeleteModalOpen] = useState(false)
  const [isDeleting, setIsDeleting] = useState(false)
  const [deleteProgress, setDeleteProgress] = useState<{
    deleted: number
    total: number
  } | null>(null)
  const [deleteError, setDeleteError] = useState("")
  const [deleteBanner, setDeleteBanner] = useState<string | null>(null)

  const selectedIdSet = useMemo(
    () => new Set(selectedRecords.map((r) => r.id)),
    [selectedRecords]
  )
  const selectionRankMap = useMemo(
    () => new Map(selectedRecords.map((r, idx) => [r.id, idx + 1])),
    [selectedRecords]
  )

  // ── Queries ────────────────────────────────────────────────────────────
  const pageKey = ["records", filters, sortBy, currentPage, user?.allowed_years]

  const { data: pageData, isLoading, isError } = useQuery({
    queryKey: pageKey,
    queryFn: () =>
      fetchRecordsPage(supabase, filters, sortBy, currentPage, user?.allowed_years),
    staleTime: 60_000,
    placeholderData: (prev: any) => prev,
  })

  useQuery({
    queryKey: ["record-stats", filters, user?.allowed_years],
    queryFn: () => fetchRecordsStats(supabase, filters, user?.allowed_years),
    staleTime: 60_000,
  })

  const { data: filterOptions } = useQuery({
    queryKey: ["filter-options", filters.category, user?.allowed_years],
    queryFn: () => fetchFilterOptions(user?.allowed_years, filters.category),
    staleTime: 5 * 60 * 1000,
  })

  // ── Prefetch next page ─────────────────────────────────────────────────
  useEffect(() => {
    const total = pageData?.total ?? 0
    const totalPages = Math.ceil(total / ITEMS_PER_PAGE)
    if (currentPage < totalPages) {
      queryClient.prefetchQuery({
        queryKey: [
          "records",
          filters,
          sortBy,
          currentPage + 1,
          user?.allowed_years,
        ],
        queryFn: () =>
          fetchRecordsPage(
            supabase,
            filters,
            sortBy,
            currentPage + 1,
            user?.allowed_years
          ),
      })
    }
  }, [pageData, currentPage, filters, sortBy, user?.allowed_years, queryClient])

  // ── Prefetch detail pages for visible records ──────────────────────────
  useEffect(() => {
    if (!pageData?.records) return
    pageData.records.forEach((record) => {
      queryClient.prefetchQuery({
        queryKey: ["survey-detail", record.survey_id],
        queryFn: () => fetchSurveyDetail(record.survey_id),
        staleTime: 2 * 60 * 1000,
      })
    })
  }, [pageData?.records, queryClient])

  // ── Selection Handlers (Admin only) ────────────────────────────────────
  function enterSelectionMode() {
    if (!isAdmin) return
    setSelectionMode(true)
    setRangeError("")
    setDeleteBanner(null)
  }

  function exitSelectionMode() {
    setSelectionMode(false)
    setSelectedRecords([])
    setShowSelectedOnly(false)
    setSelectedViewPage(1)
    setRangeError("")
    setDeleteError("")
  }

  function handleToggleSelect(record: SurveyRecord) {
    setSelectedRecords((prev) => {
      if (prev.some((r) => r.id === record.id)) {
        const next = prev.filter((r) => r.id !== record.id)
        if (next.length === 0) setShowSelectedOnly(false)
        return next
      }
      return [...prev, record]
    })
  }

  function handleTogglePageSelection() {
    const pageRecords = pageData?.records ?? []
    if (pageRecords.length === 0) return

    const allSelected = pageRecords.every((r) => selectedIdSet.has(r.id))
    if (allSelected) {
      const pageIds = new Set(pageRecords.map((r) => r.id))
      setSelectedRecords((prev) => prev.filter((r) => !pageIds.has(r.id)))
    } else {
      setSelectedRecords((prev) => {
        const existing = new Set(prev.map((r) => r.id))
        const additions = pageRecords.filter((r) => !existing.has(r.id))
        return [...prev, ...additions]
      })
    }
  }

  async function handleSelectRange(params: {
    mode: RangeSelectMode
    latestCount?: number
    rangeFrom?: number
    rangeTo?: number
    createdFrom?: string
    createdTo?: string
  }) {
    if (!isAdmin) return
    setIsFetchingRange(true)
    setRangeError("")
    setDeleteBanner(null)

    try {
      const effectiveFilters =
        params.mode === "created_at"
          ? {
              ...filters,
              createdFrom: params.createdFrom ?? "",
              createdTo: params.createdTo ?? "",
              sortBy: "newest" as const,
            }
          : params.mode === "latest"
          ? { ...filters, sortBy: "newest" as const }
          : filters

      if (params.mode === "created_at") {
        setMultipleFilters({
          createdFrom: params.createdFrom ?? "",
          createdTo: params.createdTo ?? "",
          sortBy: "newest",
          page: 1,
        })
      } else if (params.mode === "latest" && filters.sortBy !== "newest") {
        setMultipleFilters({ sortBy: "newest", page: 1 })
      } else if (filters.page !== 1) {
        setFilter("page", 1)
      }

      const { records: matched } = await fetchRecordsRange(supabase, {
        filters: effectiveFilters,
        allowed_years: user?.allowed_years,
        mode: params.mode,
        latestCount: params.latestCount,
        rangeFrom: params.rangeFrom,
        rangeTo: params.rangeTo,
        createdFrom: params.createdFrom,
        createdTo: params.createdTo,
        includeAllCategories,
      })

      if (matched.length === 0) {
        setSelectedRecords([])
        setShowSelectedOnly(false)
        setRangeError("No records matched the selected range and filters.")
        return
      }

      setSelectedRecords(matched)
      setSelectedViewPage(1)

      if (includeAllCategories) {
        setShowSelectedOnly(true)
      }
    } catch (err) {
      setRangeError(
        err instanceof Error ? err.message : "Failed to load records for range."
      )
    } finally {
      setIsFetchingRange(false)
    }
  }

  async function handleConfirmBulkDelete() {
    if (!isAdmin || selectedRecords.length === 0 || isDeleting) return

    setIsDeleting(true)
    setDeleteError("")
    const totalToDelete = selectedRecords.length
    setDeleteProgress({ deleted: 0, total: totalToDelete })

    const allIds = selectedRecords.map((r) => r.id)
    const deletedIdsSet = new Set<string>()

    try {
      for (let i = 0; i < allIds.length; i += DELETE_BATCH_SIZE) {
        const batchIds = allIds.slice(i, i + DELETE_BATCH_SIZE)
        const res = await fetch("/api/surveys/bulk-delete", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ids: batchIds }),
        })

        const payload = await res.json().catch(() => ({}))
        if (!res.ok) {
          throw new Error(
            payload.error || `Failed to delete batch starting at #${i + 1}`
          )
        }

        for (const id of batchIds) {
          deletedIdsSet.add(id)
        }
        setDeleteProgress({ deleted: deletedIdsSet.size, total: totalToDelete })
      }

      // All batches succeeded
      setSelectedRecords([])
      setShowSelectedOnly(false)
      setSelectedViewPage(1)
      setDeleteModalOpen(false)
      setDeleteBanner(
        `Successfully deleted ${deletedIdsSet.size} survey report${
          deletedIdsSet.size === 1 ? "" : "s"
        }.`
      )
    } catch (err) {
      if (deletedIdsSet.size > 0) {
        setSelectedRecords((prev) =>
          prev.filter((r) => !deletedIdsSet.has(r.id))
        )
      }
      setDeleteError(
        err instanceof Error
          ? `${err.message} (${deletedIdsSet.size} of ${totalToDelete} deleted so far)`
          : "Bulk deletion failed."
      )
    } finally {
      setIsDeleting(false)
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["records"] }),
        queryClient.invalidateQueries({ queryKey: ["record-stats"] }),
        queryClient.invalidateQueries({ queryKey: ["filter-options"] }),
        queryClient.invalidateQueries({ queryKey: ["survey-records"] }),
        queryClient.invalidateQueries({ queryKey: ["survey-stats"] }),
      ])
    }
  }

  // ── Derived ────────────────────────────────────────────────────────────
  const serverRecords = pageData?.records ?? []
  const serverTotalCount = pageData?.total ?? 0

  const isSelectedOnlyView = selectionMode && showSelectedOnly
  const activeTotalCount = isSelectedOnlyView
    ? selectedRecords.length
    : serverTotalCount
  const activeTotalPages = Math.max(
    1,
    Math.ceil(activeTotalCount / ITEMS_PER_PAGE)
  )
  const activePage = isSelectedOnlyView
    ? Math.min(selectedViewPage, activeTotalPages)
    : currentPage

  const displayedRecords = isSelectedOnlyView
    ? selectedRecords.slice(
        (activePage - 1) * ITEMS_PER_PAGE,
        activePage * ITEMS_PER_PAGE
      )
    : serverRecords

  const pageStart =
    activeTotalCount === 0 ? 0 : (activePage - 1) * ITEMS_PER_PAGE + 1
  const pageEnd = Math.min(activePage * ITEMS_PER_PAGE, activeTotalCount)
  const activeFilterCount = getActiveFilterCount(filters)

  // ── Render ─────────────────────────────────────────────────────────────
  return (
    <div className="flex flex-col gap-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-2">
        <div className="flex items-center gap-4">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-gray-900 tracking-tight">
              Survey Records
            </h1>
            <p className="text-[13px] text-gray-500 mt-0.5">
              All submitted earthing inspections · PSB Pan-India
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto shrink-0">
          {isAdmin && (
            <button
              type="button"
              onClick={selectionMode ? exitSelectionMode : enterSelectionMode}
              className={`inline-flex items-center gap-2 rounded-lg border px-3.5 py-2 text-[13px] font-semibold transition ${
                selectionMode
                  ? "border-red-200 bg-red-50 text-red-700 hover:bg-red-100"
                  : "border-gray-200 bg-white text-gray-700 hover:border-red-200 hover:bg-red-50/60 hover:text-red-700"
              }`}
            >
              <FiTrash2 size={15} />
              {selectionMode ? "Close Range Delete" : "Delete in Range"}
            </button>
          )}
          {!isVisitor && (
            <Link
              href="/dashboard/survey"
              className="inline-flex items-center gap-2 rounded-lg bg-[#027D3F] px-4 py-2 text-[13px] font-semibold text-white transition hover:bg-[#02612f]"
            >
              <FiPlus size={16} />
              New Survey
            </Link>
          )}
        </div>
      </div>

      {/* Report type tabs */}
      <div className="flex items-center gap-1 border-b border-gray-200">
        {(Object.keys(REPORT_TYPE_LABELS) as ReportType[]).map(
          (cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => {
                setFilter("category", cat)
                if (selectionMode && !includeAllCategories) {
                  setSelectedRecords([])
                  setShowSelectedOnly(false)
                }
              }}
              className={`relative px-4 py-2.5 text-[13px] font-semibold transition-colors outline-none focus-visible:ring-2 focus-visible:ring-[#027D3F] rounded-t-lg ${
                filters.category === cat
                  ? "text-[#027D3F]"
                  : "text-gray-400 hover:text-gray-600"
              }`}
            >
              {REPORT_TYPE_LABELS[cat]}
              {filters.category === cat && (
                <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-[#027D3F] rounded-full" />
              )}
            </button>
          )
        )}
      </div>

      {/* Main layout, with the filters column beside it on wide screens */}
      <div className={filtersColumnOpen ? "xl:grid xl:grid-cols-[minmax(0,1fr)_300px] xl:items-start xl:gap-6" : ""}>
      <div className="flex flex-col gap-4">
        <RecordsToolbar
          localSearch={localSearch}
          filters={filters}
          setFilter={setFilter}
          activeSecondaryCount={activeSecondaryCount}
          totalCount={serverTotalCount}
          years={filterOptions?.years ?? []}
          states={filterOptions?.states ?? []}
          districts={filterOptions?.districts ?? []}
          onOpenFilters={() =>
            window.matchMedia("(min-width: 1280px)").matches
              ? setFiltersColumnOpen((open) => !open)
              : setMobileFiltersOpen(true)
          }
          isPending={isPending}
        />

        <ActiveFilterChips
          filters={filters}
          setFilter={setFilter}
          clearFilters={clearFilters}
          totalActiveCount={totalActiveCount}
        />

        {deleteBanner && (
          <div className="flex items-center justify-between gap-3 rounded-xl border border-[#B9DEC8] bg-[#E8F5EE] px-4 py-3 text-xs font-semibold text-[#027D3F]">
            <div className="flex items-center gap-2">
              <FiCheckCircle size={15} className="shrink-0" />
              <span>{deleteBanner}</span>
            </div>
            <button
              type="button"
              onClick={() => setDeleteBanner(null)}
              className="text-[#027D3F]/70 hover:text-[#027D3F]"
              aria-label="Dismiss"
            >
              <FiX size={14} />
            </button>
          </div>
        )}

        {/* Admin Range Selector Panel */}
        {isAdmin && selectionMode && (
          <RangeSelectorPanel
            filters={filters}
            years={filterOptions?.years ?? []}
            totalMatchingCount={serverTotalCount}
            selectedRecords={selectedRecords}
            currentPageRecords={serverRecords}
            selectedIdSet={selectedIdSet}
            showSelectedOnly={showSelectedOnly}
            isFetchingRange={isFetchingRange}
            rangeError={rangeError}
            includeAllCategories={includeAllCategories}
            onChangeIncludeAllCategories={(v) => {
              setIncludeAllCategories(v)
              if (!v) {
                setShowSelectedOnly(false)
              }
            }}
            onChangeYear={(yr) => {
              setFilter("year", yr)
              setSelectedRecords([])
              setShowSelectedOnly(false)
              setSelectedViewPage(1)
              setRangeError("")
            }}
            onSelectRange={handleSelectRange}
            onTogglePageSelection={handleTogglePageSelection}
            onToggleShowSelectedOnly={() => {
              setShowSelectedOnly((prev) => !prev)
              setSelectedViewPage(1)
            }}
            onClearSelection={() => {
              setSelectedRecords([])
              setShowSelectedOnly(false)
              setSelectedViewPage(1)
            }}
            onOpenDeleteModal={() => {
              setDeleteError("")
              setDeleteProgress(null)
              setDeleteModalOpen(true)
            }}
            onExitSelectionMode={exitSelectionMode}
          />
        )}

        {/* Records */}
        {isError && !isSelectedOnlyView ? (
          <div className="rounded-xl border border-[#F5B9B9] bg-[#FDECEC] px-5 py-4 text-sm text-[#D81F26]">
            Failed to load records. Please refresh.
          </div>
        ) : isLoading && !isSelectedOnlyView ? (
          <div className="flex flex-col gap-3">
            {Array.from({ length: ITEMS_PER_PAGE }).map((_, i) => (
              <SkeletonCard key={i} />
            ))}
          </div>
        ) : displayedRecords.length > 0 ? (
          <div className="flex flex-col gap-3">
            {displayedRecords.map((record, i) => (
              <RecordCard
                key={record.id}
                record={record}
                index={i}
                selectionMode={isAdmin && selectionMode}
                isSelected={selectedIdSet.has(record.id)}
                selectionRank={selectionRankMap.get(record.id)}
                onToggleSelect={handleToggleSelect}
              />
            ))}
          </div>
        ) : (
          <EmptyState
            clearFilters={clearFilters}
            hasFilters={activeFilterCount > 0}
          />
        )}

        {/* Pagination */}
        {(!isLoading || isSelectedOnlyView) &&
          activeTotalCount > ITEMS_PER_PAGE && (
            <div className="mt-2">
              <Pagination
                currentPage={activePage}
                totalPages={activeTotalPages}
                pageStart={pageStart}
                pageEnd={pageEnd}
                totalRecords={activeTotalCount}
                onPrevious={() => {
                  const prevPage = Math.max(1, activePage - 1)
                  if (isSelectedOnlyView) {
                    setSelectedViewPage(prevPage)
                  } else {
                    setFilter("page", prevPage)
                  }
                }}
                onNext={() => {
                  const nextPage = Math.min(activeTotalPages, activePage + 1)
                  if (isSelectedOnlyView) {
                    setSelectedViewPage(nextPage)
                  } else {
                    setFilter("page", nextPage)
                  }
                }}
              />
            </div>
          )}
      </div>

      {filtersColumnOpen && (
        <div className="hidden xl:block xl:sticky xl:top-6">
          <FiltersSidebar
            onCollapse={() => setFiltersColumnOpen(false)}
            filters={filters}
            setFilter={setFilter}
            clearFilters={clearFilters}
            states={filterOptions?.states ?? []}
            districts={filterOptions?.districts ?? []}
            zones={filterOptions?.zones ?? []}
            years={filterOptions?.years ?? []}
          />
        </div>
      )}
      </div>

      {/* Filters bottom sheet / drawer (narrow screens) */}
      <FiltersSheet
        isOpen={mobileFiltersOpen}
        onClose={() => setMobileFiltersOpen(false)}
        filters={filters}
        setFilter={setFilter}
        clearFilters={clearFilters}
        states={filterOptions?.states ?? []}
        districts={filterOptions?.districts ?? []}
        zones={filterOptions?.zones ?? []}
        years={filterOptions?.years ?? []}
      />

      {/* Admin Bulk Delete Confirmation Modal */}
      {isAdmin && (
        <BulkDeleteConfirmModal
          isOpen={deleteModalOpen}
          selectedRecords={selectedRecords}
          isDeleting={isDeleting}
          progress={deleteProgress}
          error={deleteError}
          onClose={() => {
            if (!isDeleting) setDeleteModalOpen(false)
          }}
          onConfirmDelete={handleConfirmBulkDelete}
        />
      )}
    </div>
  )
}

// ── Sub-components ─────────────────────────────────────────────────────────

function EmptyState({
  clearFilters,
  hasFilters,
}: {
  clearFilters: () => void
  hasFilters: boolean
}) {
  return (
    <div className="flex min-h-[280px] flex-col items-center justify-center rounded-xl border border-dashed border-gray-200 bg-white p-8 text-center">
      <FiClipboard size={36} className="text-gray-200" />
      <p className="mt-4 text-base font-bold text-gray-800">
        {hasFilters ? "No records match these filters" : "No survey records yet"}
      </p>
      <p className="mt-1 max-w-sm text-sm text-gray-400">
        {hasFilters
          ? "Try adjusting your filters or search query."
          : "Submit your first earthing survey to see it here."}
      </p>
      {hasFilters && (
        <button
          type="button"
          onClick={clearFilters}
          className="mt-5 rounded-xl bg-[#027D3F] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#02612f]"
        >
          Clear filters
        </button>
      )}
    </div>
  )
}
