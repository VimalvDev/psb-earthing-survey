"use client"

// One key and one fetch per kind of report data, shared by every page that shows it,
// so a prefetch on one page is a cache hit on the next.
import { queryOptions, type QueryClient } from "@tanstack/react-query"
import { createClient } from "@/lib/supabase/client"
import { applyAllowedYears } from "@/features/records/query"
import { readAll } from "@/features/dashboard/stats"
import { ALL_STATES } from "@/features/summary/states"
import type { ReportType } from "@/features/records/types"
import type { LoggedInUser } from "@/lib/hooks/use-current-user"

const MINUTE = 60 * 1000

/** Keys to invalidate after a report or branch is created, edited or deleted. */
export const REPORT_DATA_KEYS = [
  ["records"],
  ["survey-detail"],
  ["survey-stats"],
  ["filter-options"],
  ["dashboard"],
  ["dashboard-state"],
  ["dashboard-list"],
  ["branch-progress"],
  ["edit-schedule"],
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

/**
 * States, districts, zones and financial years found in the reports of one type.
 * Waits for the signed-in user (undefined while loading), so it never runs without their allowed_years.
 */
export const filterOptionsQuery = (category: ReportType, user: LoggedInUser | null | undefined) =>
  queryOptions({
    queryKey: ["filter-options", category, user?.allowed_years],
    enabled: !!user,
    staleTime: 10 * MINUTE,
    gcTime: 30 * MINUTE,
    queryFn: async () => {
      const supabase = createClient()
      const rows = await readAll<{ district: string | null; zone: string | null; financial_year: string | null }>((head) =>
        applyAllowedYears(
          supabase.from("surveys").select("district, zone, financial_year", { count: "exact", head }).eq("report_type", category),
          user?.allowed_years
        ).order("id")
      )
      const distinct = (values: (string | null)[]) => [...new Set(values.filter((v): v is string => !!v))]
      return {
        states: ALL_STATES.map((s) => s.label).sort(),
        districts: distinct(rows.map((r) => r.district)).sort(),
        zones: distinct(rows.map((r) => r.zone)).sort(),
        years: distinct(rows.map((r) => r.financial_year)).sort((a, b) => b.localeCompare(a)),
      }
    },
  })
