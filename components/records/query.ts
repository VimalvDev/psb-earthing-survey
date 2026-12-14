import { SupabaseClient } from "@supabase/supabase-js"
import { getStateAliases } from "@/components/summary/states"
import {
  Filters,
  SortBy,
  SurveyRecord,
  ITEMS_PER_PAGE,
  toCreatedAtBoundIso,
} from "./types"

export function applyAllowedYears(q: any, allowed_years?: string[]) {
  if (allowed_years && allowed_years.length > 0) {
    const orConditions = allowed_years.map((year) => `financial_year.eq.${year}`)
    return q.or(orConditions.join(","))
  }
  return q
}

export function applyRecordFilters(
  q: any,
  filters: Filters,
  allowed_years?: string[],
  options?: { includeAllCategories?: boolean; skipStatus?: boolean }
) {
  if (!options?.includeAllCategories) {
    q = q.eq("branches.branch_category", filters.category)
  }

  q = applyAllowedYears(q, allowed_years)

  const search = filters.search.trim()
  if (search) {
    q = q.or(
      `branch_name.ilike.%${search}%,bic.ilike.%${search}%,district.ilike.%${search}%,state.ilike.%${search}%,surveyor_emp_id.ilike.%${search}%`
    )
  }

  if (!options?.skipStatus && filters.status !== "All") {
    if (filters.status === "Flagged") {
      q = q.in("overall_status", ["Flagged", "Fail"])
    } else {
      q = q.eq("overall_status", filters.status)
    }
  }

  if (filters.state) {
    const aliases = getStateAliases(filters.state)
    const orCond = aliases.map((a) => `state.ilike.%${a}%`).join(",")
    q = q.or(orCond)
  }

  if (filters.district) q = q.ilike("district", filters.district)
  if (filters.zone) q = q.eq("zone", filters.zone)

  if (filters.year) {
    q = q.eq("financial_year", filters.year)
  }

  if (filters.dateFrom) q = q.gte("visit_date", filters.dateFrom)
  if (filters.dateTo) q = q.lte("visit_date", filters.dateTo)

  const createdFromIso = toCreatedAtBoundIso(filters.createdFrom, "start")
  if (createdFromIso) q = q.gte("created_at", createdFromIso)

  const createdToIso = toCreatedAtBoundIso(filters.createdTo, "end")
  if (createdToIso) q = q.lte("created_at", createdToIso)

  if (filters.pnMin) q = q.gte("readings->>EP-1::numeric", filters.pnMin)
  if (filters.pnMax) q = q.lte("readings->>EP-1::numeric", filters.pnMax)
  if (filters.peMin) q = q.gte("readings->>EP-2::numeric", filters.peMin)
  if (filters.peMax) q = q.lte("readings->>EP-2::numeric", filters.peMax)

  return q
}

export function applyRecordSort(q: any, sortBy: SortBy) {
  if (sortBy === "newest") {
    return q
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
  }
  if (sortBy === "oldest") {
    return q
      .order("created_at", { ascending: true })
      .order("id", { ascending: true })
  }
  if (sortBy === "branch") {
    return q
      .order("bic", { ascending: true })
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
  }
  return q
}

function mapSurveyRows(data: any[] | null): SurveyRecord[] {
  return (data ?? []).map((row: any) => {
    const { branches, ...rest } = row
    return {
      ...rest,
      branch_category: branches?.branch_category ?? null,
    } as SurveyRecord
  })
}

export async function fetchRecordsPage(
  supabase: SupabaseClient,
  filters: Filters,
  sortBy: SortBy,
  page: number,
  allowed_years?: string[]
) {
  let q = supabase
    .from("surveys")
    .select(
      "id, survey_id, bic, branch_name, state, district, zone, visit_date, financial_year, surveyor_emp_id, surveyor_name, surveyor_email, overall_status, readings, remarks, next_inspection_date, equipment, site_photo, created_at, branches!inner(branch_category)",
      { count: "exact" }
    )

  q = applyRecordFilters(q, filters, allowed_years)
  q = applyRecordSort(q, sortBy)

  const from = (page - 1) * ITEMS_PER_PAGE
  const { data, error, count } = await q.range(from, from + ITEMS_PER_PAGE - 1)
  if (error) throw error

  return { records: mapSurveyRows(data), total: count ?? 0 }
}

export async function fetchRecordsStats(
  supabase: SupabaseClient,
  filters: Filters,
  allowed_years?: string[]
) {
  const [p, f] = await Promise.all([
    applyRecordFilters(
      supabase
        .from("surveys")
        .select("id, branches!inner(branch_category)", {
          count: "exact",
          head: true,
        })
        .eq("overall_status", "Pass"),
      filters,
      allowed_years,
      { skipStatus: true }
    ),
    applyRecordFilters(
      supabase
        .from("surveys")
        .select("id, branches!inner(branch_category)", {
          count: "exact",
          head: true,
        })
        .in("overall_status", ["Flagged", "Fail"]),
      filters,
      allowed_years,
      { skipStatus: true }
    ),
  ])
  return { pass: p.count ?? 0, fail: f.count ?? 0 }
}

export type RangeSelectMode = "latest" | "position" | "created_at"

export interface FetchRangeParams {
  filters: Filters
  allowed_years?: string[]
  mode: RangeSelectMode
  latestCount?: number
  rangeFrom?: number
  rangeTo?: number
  createdFrom?: string
  createdTo?: string
  includeAllCategories?: boolean
}

const MAX_RANGE_FETCH = 10000
const CHUNK_SIZE = 1000

export async function fetchRecordsRange(
  supabase: SupabaseClient,
  params: FetchRangeParams
): Promise<{ records: SurveyRecord[]; totalMatching: number }> {
  const {
    filters,
    allowed_years,
    mode,
    latestCount = 500,
    rangeFrom = 1,
    rangeTo = 500,
    createdFrom = "",
    createdTo = "",
    includeAllCategories = false,
  } = params

  const effectiveFilters: Filters =
    mode === "created_at"
      ? { ...filters, createdFrom, createdTo }
      : filters

  const effectiveSort: SortBy =
    mode === "latest" || mode === "created_at" ? "newest" : filters.sortBy

  const selectCols = includeAllCategories
    ? "id, survey_id, bic, branch_name, state, district, zone, visit_date, financial_year, surveyor_emp_id, surveyor_name, surveyor_email, overall_status, site_photo, created_at, branches(branch_category)"
    : "id, survey_id, bic, branch_name, state, district, zone, visit_date, financial_year, surveyor_emp_id, surveyor_name, surveyor_email, overall_status, site_photo, created_at, branches!inner(branch_category)"

  let startIndex = 0
  let endIndex = MAX_RANGE_FETCH - 1

  if (mode === "latest") {
    const safeCount = Math.max(1, Math.min(MAX_RANGE_FETCH, Math.floor(latestCount)))
    startIndex = 0
    endIndex = safeCount - 1
  } else if (mode === "position") {
    const safeFrom = Math.max(1, Math.floor(rangeFrom))
    const safeTo = Math.max(safeFrom, Math.floor(rangeTo))
    const cappedTo = Math.min(safeTo, safeFrom + MAX_RANGE_FETCH - 1)
    startIndex = safeFrom - 1
    endIndex = cappedTo - 1
  }

  const collected: SurveyRecord[] = []
  let totalMatching = 0
  let cursor = startIndex

  while (cursor <= endIndex) {
    const chunkEnd = Math.min(cursor + CHUNK_SIZE - 1, endIndex)
    let q = supabase.from("surveys").select(selectCols, { count: "exact" })
    q = applyRecordFilters(q, effectiveFilters, allowed_years, {
      includeAllCategories,
    })
    q = applyRecordSort(q, effectiveSort)

    const { data, error, count } = await q.range(cursor, chunkEnd)
    if (error) throw error

    if (cursor === startIndex && typeof count === "number") {
      totalMatching = count
    }

    const mapped = mapSurveyRows(data)
    collected.push(...mapped)

    const expected = chunkEnd - cursor + 1
    if (mapped.length < expected) {
      break
    }

    cursor = chunkEnd + 1
  }

  return { records: collected, totalMatching }
}
