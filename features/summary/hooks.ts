"use client"

import { useQuery, keepPreviousData } from "@tanstack/react-query"
import { createClient } from "@/lib/supabase/client"
import { ALL_STATES, STATE_ALIASES } from "@/features/summary/states"

function normalize(value: string) {
  return value.trim().toUpperCase().replace(/\s+/g, " ")
}

const NORMALIZED_STATES = new Map<string, {key: string, label: string}>()
ALL_STATES.forEach(s => NORMALIZED_STATES.set(normalize(s.key), s))
Object.entries(STATE_ALIASES).forEach(([alias, target]) => {
  const targetState = ALL_STATES.find(s => s.label === target)
  if (targetState) {
    NORMALIZED_STATES.set(normalize(alias), targetState)
  }
})

import { ReportType } from "@/features/records/types"
import { applyAllowedYears } from "@/features/records/query"

export function useStateWiseCounts(year: string | undefined, category: ReportType, allowed_years?: string[]) {
  const supabase = createClient()

  return useQuery({
    queryKey: ["survey-state-counts", year, category, allowed_years],
    queryFn: async ({ signal }) => {
      let allData: any[] = []
      let from = 0
      
      while (true) {
        let q = supabase.from("surveys").select("state, branch_name, bic")
        
        q = q.eq("report_type", category)
        
        q = applyAllowedYears(q, allowed_years)
        
        if (year) {
          q = q.eq("financial_year", year)
        }

        const { data, error } = await q.range(from, from + 999).abortSignal(signal)

        if (error) throw error
        
        allData = allData.concat(data || [])
        if (!data || data.length < 1000) break
        from += 1000
      }

      const data = allData

      const counts = new Map<string, number>()
      for (const state of ALL_STATES) counts.set(state.label, 0)

      let otherCount = 0
      const unrecognizedStates: Array<{state: string, bic: string, branchName: string}> = []
      for (const row of data ?? []) {
        const raw = row.state?.trim()
        if (!raw) continue
        const match = NORMALIZED_STATES.get(normalize(raw))
        if (match) {
          counts.set(match.label, (counts.get(match.label) ?? 0) + 1)
        } else {
          otherCount += 1
          unrecognizedStates.push({
            state: raw,
            bic: row.bic || "Unknown",
            branchName: row.branch_name || "Unknown Branch"
          })
        }
      }

      const breakdown = ALL_STATES.map((state) => ({
        state: state.label,
        count: counts.get(state.label) ?? 0,
      })).sort((a, b) => b.count - a.count)

      return { breakdown, otherCount, unrecognizedStates }
    },
    placeholderData: keepPreviousData,
    staleTime: 60 * 1000,
  })
}

/** AMC reports against the full branch list. */
export function useCoverageStats(year?: string, allowed_years?: string[]) {
  const supabase = createClient()

  return useQuery({
    queryKey: ["survey-coverage", year, allowed_years],
    enabled: !!year,
    queryFn: async ({ signal }) => {
      // 1. Branch Universe query
      const { count: universe, error: err1 } = await supabase
        .from("branches")
        .select("*", { count: "exact", head: true })
        .abortSignal(signal)
      if (err1) throw err1

      // 2. Submitted Reports query
      let q = supabase
        .from("surveys")
        .select("id", { count: "exact", head: true })
        .eq("financial_year", year)
        .eq("report_type", "amc")
      
      q = applyAllowedYears(q, allowed_years)
      
      const { count: submitted, error: err2 } = await q.abortSignal(signal)
      if (err2) throw err2

      const uni = universe ?? 0
      const sub = submitted ?? 0
      const remaining = Math.max(0, uni - sub)
      let coverage = 0
      if (uni > 0) {
        coverage = (sub / uni) * 100
      }

      return { universe: uni, submitted: sub, remaining, coverage }
    },
    placeholderData: keepPreviousData,
    staleTime: 5 * 60 * 1000,
  })
}