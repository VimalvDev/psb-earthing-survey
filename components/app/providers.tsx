"use client"

import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { useState } from "react"
import { Heartbeat } from "@/components/app/heartbeat"
import { PwaProvider } from "@/components/app/pwa-provider"
import { PerfProbe } from "@/components/app/perf-probe" // PERF-TEMP

export function Providers({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(() => new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 60 * 1000,        // cached data is reused instantly for 1 minute
        refetchOnWindowFocus: false,
      },
    },
  }))

  return (
    <QueryClientProvider client={queryClient}>
      <PwaProvider>
        <Heartbeat />
        <PerfProbe /> {/* PERF-TEMP */}
        {children}
      </PwaProvider>
    </QueryClientProvider>
  )
}
