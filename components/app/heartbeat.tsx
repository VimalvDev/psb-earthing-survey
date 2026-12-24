"use client"

import { useEffect, useRef } from "react"
import { createClient } from "@/lib/supabase/client"

export function Heartbeat() {
  const supabase = createClient()
  const intervalRef = useRef<NodeJS.Timeout | null>(null)

  useEffect(() => {
    // Only start if we are authenticated
    // getSession() reads the local session (no network); the server verifies it
    const checkAuthAndPing = async () => {
      const { data: { session } } = await supabase.auth.getSession()
      if (session) {
        fetch('/api/heartbeat', { method: 'POST' }).catch(console.error)
      }
    }

    const startPinging = () => {
      if (!intervalRef.current) {
        checkAuthAndPing()
        // Ping every 60 seconds while the tab is visible (Admin counts 2 minutes as online)
        intervalRef.current = setInterval(checkAuthAndPing, 60_000)
      }
    }

    const stopPinging = () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current)
        intervalRef.current = null
      }
    }

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        startPinging()
      } else {
        stopPinging()
      }
    }

    // Start immediately if visible
    if (document.visibilityState === 'visible') {
      startPinging()
    }

    document.addEventListener('visibilitychange', handleVisibilityChange)

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange)
      stopPinging()
    }
  }, [])

  return null // This is a silent background component
}
