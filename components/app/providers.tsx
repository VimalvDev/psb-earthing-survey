"use client"

import { QueryClient, QueryClientProvider, useQueryClient } from "@tanstack/react-query"
import { useEffect, useState } from "react"
import { MotionConfig } from "framer-motion"
import { createClient } from "@/lib/supabase/client"
import { Heartbeat } from "@/components/app/heartbeat"
import { PwaProvider } from "@/components/app/pwa-provider"

export function Providers({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(() => new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 60 * 1000,        // cached data is reused instantly for 1 minute
        gcTime: 10 * 60 * 1000,      // and kept for going back to it
        refetchOnWindowFocus: false,
      },
    },
  }))

  return (
    <QueryClientProvider client={queryClient}>
      <PwaProvider>
        <ClearCacheOnUserChange />
        <Heartbeat />
        {/* framer-motion drops movement (keeps fades) for people who ask for reduced motion */}
        <MotionConfig reducedMotion="user">{children}</MotionConfig>
      </PwaProvider>
    </QueryClientProvider>
  )
}

/** One user's cached data (and role) must never show for another: drop the cache when the user changes. */
function ClearCacheOnUserChange() {
  const queryClient = useQueryClient()
  useEffect(() => {
    let userId: string | undefined
    const { data } = createClient().auth.onAuthStateChange((event, session) => {
      const next = session?.user.id
      if (event !== "INITIAL_SESSION" && next !== userId) queryClient.clear()
      userId = next
    })
    return () => data.subscription.unsubscribe()
  }, [queryClient])
  return null
}
