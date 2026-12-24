"use client"
// PERF-TEMP: measures click → first change → full content per page and sends it to /api/perf-log. Delete when done.
import { useEffect, useRef } from "react"
import { usePathname } from "next/navigation"
import { useIsFetching } from "@tanstack/react-query"

const seen = new Set<string>()
const pattern = (p: string) => p.replace(/\/dashboard\/records\/[^/]+/, "/dashboard/records/[id]").replace(/\/states\/[^/]+/, "/states/[state]")

export function PerfProbe() {
  const pathname = usePathname()
  const fetching = useIsFetching()
  const nav = useRef<{ start: number; path: string; kind: "load" | "nav"; firstChange?: number; sent?: boolean } | null>(null)
  const clickAt = useRef<number | null>(null)

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const a = (e.target as HTMLElement).closest("a[href]") as HTMLAnchorElement | null
      if (a && a.origin === location.origin) clickAt.current = performance.now()
    }
    document.addEventListener("pointerdown", onClick, true)
    return () => document.removeEventListener("pointerdown", onClick, true)
  }, [])

  useEffect(() => {
    const first = nav.current === null
    const start = first ? 0 : (clickAt.current ?? performance.now())
    clickAt.current = null
    nav.current = { start, path: pathname, kind: first ? "load" : "nav" }
    requestAnimationFrame(() => {
      if (nav.current?.path === pathname) nav.current.firstChange = performance.now() - start
    })
  }, [pathname])

  useEffect(() => {
    const n = nav.current
    if (!n || n.sent || fetching > 0) return
    const t = setTimeout(() => {
      if (n.sent || nav.current !== n) return
      n.sent = true
      const res = performance.getEntriesByType("resource").filter((r) => r.startTime >= n.start) as PerformanceResourceTiming[]
      const slow = res.reduce<PerformanceResourceTiming | null>((m, r) => (!m || r.duration > m.duration ? r : m), null)
      const key = pattern(n.path)
      const body = {
        path: n.path,
        kind: n.kind,
        visit: seen.has(key) ? "return" : "first",
        firstChange: n.firstChange,
        fullContent: performance.now() - n.start - 150,
        requests: res.length,
        bytes: res.reduce((s, r) => s + (r.transferSize || r.encodedBodySize || 0), 0),
        slowestMs: slow?.duration,
        slowest: slow ? new URL(slow.name).pathname : "-",
      }
      seen.add(key)
      navigator.sendBeacon("/api/perf-log", new Blob([JSON.stringify(body)], { type: "application/json" }))
    }, 150) // settle: no query fetching for 150ms
    return () => clearTimeout(t)
  }, [fetching, pathname])

  return null
}
