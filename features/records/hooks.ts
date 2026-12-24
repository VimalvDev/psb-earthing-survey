"use client"

import { useQuery } from "@tanstack/react-query"
import { ReportType } from "@/features/records/types"
import { useCurrentUser } from "@/lib/hooks/use-current-user"
import { filterOptionsQuery } from "@/features/records/queries"

/** Same data and key as the Records filters, so both share one cached copy. */
export function useFilterOptions(category: ReportType) {
  const { data: user } = useCurrentUser()
  return useQuery(filterOptionsQuery(category, user))
}