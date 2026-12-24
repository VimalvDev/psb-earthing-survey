"use client"

import { useQuery } from "@tanstack/react-query"
import { createClient } from "@/lib/supabase/client"
import { useCurrentUser } from "@/lib/hooks/use-current-user"
import { deriveFinancialYear } from "@/lib/financial-year"
import { visitDateToIso } from "@/lib/visit-date"
import { useFilterOptions } from "@/features/records/hooks"
import { applyAllowedYears } from "@/features/records/query"
import { ReportType } from "@/features/records/types"
import {
  buildProgress,
  distinctPurchaseOrders,
  ProgressBranch,
  ProgressSurvey,
  PurchaseOrder,
  startOfToday,
} from "@/features/dashboard/progress"

/** Years this user may open, and the one to show: the requested one, else the current financial year. */
export function useDashboardYear(requested?: string) {
  const { data: user } = useCurrentUser()
  const { data: amc } = useFilterOptions("amc")
  const { data: installation } = useFilterOptions("installation")
  if (!user) return { years: [], year: undefined, noAccess: false }

  const current = deriveFinancialYear(visitDateToIso("", new Date()) ?? "") ?? ""
  const allowed = user.allowed_years ?? []
  // The user's own years are always listed, even before the first report of that year
  const years = [...new Set([current, ...(amc?.years ?? []), ...(installation?.years ?? []), ...allowed])]
    .filter((y) => y && y !== "NONE" && (allowed.length === 0 || allowed.includes(y)))
    .sort((a, b) => b.localeCompare(a))

  const year = [requested, current].find((y) => y && years.includes(y)) ?? years[0]
  return { years, year, noAccess: years.length === 0 }
}

/** Reports done against the branch list of that type, for one financial year. */
export function useProgressCounts(type: ReportType, year?: string) {
  const supabase = createClient()
  const { data: user } = useCurrentUser()

  return useQuery({
    queryKey: ["branch-progress", "counts", type, year, user?.allowed_years],
    enabled: !!year && !!user, // never without the user's allowed_years
    staleTime: 60 * 1000, // report changes invalidate "branch-progress" at once
    queryFn: async ({ signal }) => {
      const surveys = () =>
        applyAllowedYears(
          supabase
            .from("surveys")
            .select("id", { count: "exact", head: true })
            .eq("financial_year", year)
            .eq("report_type", type),
          user?.allowed_years
        )
      const results = await Promise.all([
        supabase.from("branches").select("id", { count: "exact", head: true }).eq("report_type", type).abortSignal(signal),
        surveys().abortSignal(signal),
        surveys().gte("created_at", startOfToday().toISOString()).abortSignal(signal),
      ])
      const failed = results.find((r) => r.error)
      if (failed) throw failed.error
      const [total, done, today] = results.map((r) => r.count ?? 0)
      return { total, done, today, pending: Math.max(0, total - done) }
    },
  })
}

/** Purchase orders on the New Implementation list, newest first. */
export function usePurchaseOrders() {
  const supabase = createClient()

  return useQuery({
    queryKey: ["branch-progress", "purchase-orders"],
    queryFn: async ({ signal }) =>
      distinctPurchaseOrders(
        await fetchAll<PurchaseOrder>((from, to) =>
          supabase
            .from("branches")
            .select("po_no, po_date")
            .eq("report_type", "installation")
            .not("po_no", "is", null)
            .order("po_date", { ascending: false, nullsFirst: false })
            .order("id", { ascending: true })
            .range(from, to)
            .abortSignal(signal)
        )
      ),
  })
}

async function fetchAll<T>(page: (from: number, to: number) => PromiseLike<{ data: unknown; error: unknown }>) {
  const rows: T[] = []
  for (let from = 0; ; from += 1000) {
    const { data, error } = await page(from, from + 999)
    if (error) throw error
    const chunk = (data ?? []) as T[]
    rows.push(...chunk)
    if (chunk.length < 1000) return rows
  }
}

/** Every branch of that type with its report for the year, if it has one. */
export function useBranchProgress(type: ReportType, year?: string) {
  const supabase = createClient()
  const { data: user } = useCurrentUser()

  return useQuery({
    queryKey: ["branch-progress", "rows", type, year, user?.allowed_years],
    enabled: !!year && !!user, // never without the user's allowed_years
    staleTime: 60 * 1000,
    queryFn: async ({ signal }) => {
      const [branches, surveys] = await Promise.all([
        fetchAll<ProgressBranch>((from, to) =>
          supabase
            .from("branches")
            .select("id, bic, branch_name, state, district, po_no, po_date")
            .eq("report_type", type)
            .order("bic", { ascending: true })
            .range(from, to)
            .abortSignal(signal)
        ),
        fetchAll<ProgressSurvey>((from, to) =>
          applyAllowedYears(
            supabase
              .from("surveys")
              .select("branch_id, survey_id, created_at")
              .eq("financial_year", year)
              .eq("report_type", type),
            user?.allowed_years
          )
            .order("id", { ascending: true })
            .range(from, to)
            .abortSignal(signal)
        ),
      ])
      return buildProgress(branches, surveys)
    },
  })
}
