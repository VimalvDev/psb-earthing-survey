"use client"

// One key and one fetch per kind of report data, shared by every page that shows it,
// so a prefetch on one page is a cache hit on the next.
import { queryOptions, type QueryClient } from "@tanstack/react-query"
import { createClient } from "@/lib/supabase/client"
import { applyAllowedYears } from "@/features/records/query"
import { ALL_STATES } from "@/features/summary/states"
import type { ReportType } from "@/features/records/types"

const MINUTE = 60 * 1000

/** Keys to invalidate after a report is created, edited or deleted. */
export const REPORT_DATA_KEYS = [
  ["records"],
  ["survey-detail"],
  ["survey-stats"],
  ["filter-options"],
  ["dashboard"],
  ["dashboard-state"],
  ["dashboard-list"],
  ["branch-progress"],
] as const

/** After a report is created, edited or deleted: lists, that record, counts and the dashboard. */
export const invalidateReportData = (queryClient: QueryClient) =>
  Promise.all(REPORT_DATA_KEYS.map((queryKey) => queryClient.invalidateQueries({ queryKey })))

/** One full report, with the engineer's name filled in from their profile when the report has none. */
export const surveyDetailQuery = (surveyId: string) =>
  queryOptions({
    queryKey: ["survey-detail", surveyId],
    staleTime: MINUTE,
    gcTime: 5 * MINUTE,
    queryFn: async () => {
      const supabase = createClient()
      const { data, error } = await supabase.from("surveys").select("*").eq("survey_id", surveyId).single()
      if (error) throw error

      let surveyor_name: string = data.surveyor_name || ""
      let surveyor_mobile: string = data.surveyor_mobile || ""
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
    },
  })

/** States, districts, zones and financial years found in the reports of one type. */
export const filterOptionsQuery = (category: ReportType, allowedYears?: string[]) =>
  queryOptions({
    queryKey: ["filter-options", category, allowedYears],
    staleTime: 10 * MINUTE,
    gcTime: 30 * MINUTE,
    queryFn: async () => {
      const supabase = createClient()
      // Page through all rows: a single select is capped at 1000 rows by Supabase
      const rows: { district: string | null; zone: string | null; financial_year: string | null }[] = []
      for (let from = 0; ; from += 1000) {
        const q = applyAllowedYears(
          supabase.from("surveys").select("district, zone, financial_year").eq("report_type", category),
          allowedYears
        )
        const { data, error } = await q.order("id").range(from, from + 999)
        if (error) throw error
        rows.push(...(data ?? []))
        if (!data || data.length < 1000) break
      }
      const distinct = (values: (string | null)[]) => [...new Set(values.filter((v): v is string => !!v))]
      return {
        states: ALL_STATES.map((s) => s.label).sort(),
        districts: distinct(rows.map((r) => r.district)).sort(),
        zones: distinct(rows.map((r) => r.zone)).sort(),
        years: distinct(rows.map((r) => r.financial_year)).sort((a, b) => b.localeCompare(a)),
      }
    },
  })
