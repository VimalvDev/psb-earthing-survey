"use client"

import { useQuery } from "@tanstack/react-query"
import type { ReportType } from "@/features/records/types"
import type { DashboardStats } from "@/features/dashboard/stats"

export type Dashboard = DashboardStats & { type: ReportType; year: string; years: string[]; canSubmit: boolean; canAddBranches: boolean }
export type DashboardResponse = Dashboard | { noAccess: true; years: string[] }

/** The dashboard numbers for one report type and year; the server picks the year when none is given. */
export function useDashboard(type: ReportType, year?: string) {
  const query = useQuery({
    queryKey: ["dashboard", type, year ?? ""],
    staleTime: 60 * 1000, // submitting, editing or deleting a report invalidates it at once
    queryFn: async ({ signal }): Promise<DashboardResponse> => {
      const q = new URLSearchParams({ type, ...(year && { year }) })
      const res = await fetch(`/api/dashboard?${q}`, { signal })
      if (!res.ok) throw new Error("Could not load the dashboard")
      return res.json()
    },
  })
  const dashboard = query.data && !("noAccess" in query.data) ? query.data : undefined
  return { ...query, dashboard }
}

/** URL segment for a state key; a blank state still needs a segment. */
export const stateSlug = (key: string) => encodeURIComponent(key || "-")
export const stateFromSlug = (slug: string) => {
  const key = decodeURIComponent(slug)
  return key === "-" ? "" : key
}
