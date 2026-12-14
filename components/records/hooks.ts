"use client"

import { useQuery, keepPreviousData } from "@tanstack/react-query"
import { createClient } from "@/lib/supabase/client"
import { Filters, SortBy, SurveyRecord, ITEMS_PER_PAGE } from "./types"
import { useCurrentUser } from "@/lib/hooks/use-current-user"
import { escapeOrSearch } from "./query"

export function buildQuery(supabase: ReturnType<typeof createClient>, filters: Filters, sortBy: SortBy) {
  let q = supabase.from("surveys").select(
    "id, survey_id, bic, branch_name, state, district, zone, visit_date, surveyor_emp_id, surveyor_email, overall_status, readings, site_photo, created_at, branches!inner(branch_category)",
    { count: "exact" }
  )

  if (filters.category) {
    q = q.eq("branches.branch_category", filters.category)
  }

  const search = filters.search.trim()
  if (search) {
    const v = `"%${escapeOrSearch(search)}%"`
    q = q.or(
      `branch_name.ilike.${v},bic.ilike.${v},district.ilike.${v},state.ilike.${v},surveyor_emp_id.ilike.${v}`
    )
  }
  if (filters.status !== "All") q = q.eq("overall_status", filters.status)
  
  if (filters.state) {
    const { getStateAliases } = require("@/components/summary/states")
    const aliases = getStateAliases(filters.state)
    const orCond = aliases.map((a: string) => `state.ilike.%${a}%`).join(',')
    q = q.or(orCond)
  }
  if (filters.zone)  q = q.eq("zone", filters.zone)
  if (filters.year) {
    q = q.eq("financial_year", filters.year)
  }
  if (filters.dateFrom) q = q.gte("visit_date", filters.dateFrom)
  if (filters.dateTo)   q = q.lte("visit_date", filters.dateTo)

  if (sortBy === "newest") q = q.order("created_at", { ascending: false })
  if (sortBy === "oldest") q = q.order("created_at", { ascending: true })
  if (sortBy === "branch") q = q.order("bic", { ascending: true })

  return q
}

export function applyAllowedYears(q: any, allowed_years?: string[]) {
  if (allowed_years && allowed_years.length > 0) {
    const orConditions = allowed_years.map(year => `financial_year.eq.${year}`);
    return q.or(orConditions.join(","));
  }
  return q;
}

export function useSurveyRecords(filters: Filters, sortBy: SortBy, page: number) {
  const supabase = createClient()
  const { data: user } = useCurrentUser()

  return useQuery({
    queryKey: ["survey-records", filters, sortBy, page, user?.allowed_years],
    queryFn: async ({ signal }) => {
      const from = (page - 1) * ITEMS_PER_PAGE
      const to   = from + ITEMS_PER_PAGE - 1
      let q = buildQuery(supabase, filters, sortBy)
      q = applyAllowedYears(q, user?.allowed_years)
      const { data, error, count } = await q
        .range(from, to)
        .abortSignal(signal)
      if (error) throw error
      return { records: (data as unknown as SurveyRecord[]) ?? [], totalCount: count ?? 0 }
    },
    placeholderData: keepPreviousData,
  })
}

export function useSurveyStats(filters: Filters) {
  const supabase = createClient()
  const { data: user } = useCurrentUser()

  return useQuery({
    queryKey: ["survey-stats", filters, user?.allowed_years],
    queryFn: async ({ signal }) => {
      // Helper to build the base query with all filters applied
      const buildBase = () => {
        let q = supabase.from("surveys").select("id, branches!inner(branch_category)", { count: "exact", head: true })
        if (filters.category) {
          q = q.eq("branches.branch_category", filters.category)
        }
        q = applyAllowedYears(q, user?.allowed_years)
        const search = filters.search.trim()
        if (search) {
          const v = `"%${escapeOrSearch(search)}%"`
          q = q.or(`branch_name.ilike.${v},bic.ilike.${v},district.ilike.${v},state.ilike.${v}`)
        }
        
        if (filters.state) {
          const { getStateAliases } = require("@/components/summary/states")
          const aliases = getStateAliases(filters.state)
          const orCond = aliases.map((a: string) => `state.ilike.%${a}%`).join(',')
          q = q.or(orCond)
        }
        
        if (filters.zone)  q = q.eq("zone", filters.zone)
        if (filters.year) {
          q = q.eq("financial_year", filters.year)
        }
        if (filters.dateFrom) q = q.gte("visit_date", filters.dateFrom)
        if (filters.dateTo)   q = q.lte("visit_date", filters.dateTo)
        return q
      }

      // Run pass and fail count queries in parallel
      const [passRes, failRes] = await Promise.all([
        buildBase().eq("overall_status", "Pass").abortSignal(signal),
        buildBase().or("overall_status.eq.Flagged,overall_status.eq.Fail").abortSignal(signal),
      ])

      if (passRes.error) throw passRes.error
      if (failRes.error) throw failRes.error

      return { pass: passRes.count ?? 0, fail: failRes.count ?? 0 }
    },
    placeholderData: keepPreviousData,
  })
}

export function useFilterOptions(category?: string) {
  const supabase = createClient()
  const { data: user } = useCurrentUser()

  return useQuery({
    queryKey: ["survey-filter-options", category, user?.allowed_years],
    queryFn: async () => {
      let allData: any[] = []
      let from = 0
      
      while (true) {
        let q = supabase.from("surveys").select("state, zone, financial_year, branches!inner(branch_category)")
        
        q = q.eq("branches.branch_category", category || "existing_amc")
        
        q = applyAllowedYears(q, user?.allowed_years)
        
        const { data, error } = await q.range(from, from + 999)
        if (error) break
        
        allData = allData.concat(data || [])
        if (!data || data.length < 1000) break
        from += 1000
      }
      
      const data = allData
      const { ALL_STATES } = await import("@/components/summary/states")

      return {
        states: ALL_STATES.map(s => s.label).sort(),
        zones:  [...new Set((data ?? []).map((r) => r.zone).filter(Boolean))].sort() as string[],
        // Use financial_year column directly — no client-side date derivation
        years:  ([...new Set((data ?? []).map((r) => r.financial_year).filter(Boolean) as string[])]).sort((a, b) => b.localeCompare(a)),
      }
    },
    staleTime: 5 * 60 * 1000,
  })
}