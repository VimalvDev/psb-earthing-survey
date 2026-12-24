"use client"

import { useLayoutEffect, useRef, useState } from "react"

/**
 * The green underline under the active tab, sliding between tabs (150ms, transform only).
 * Put it last inside the tab bar (which must be `relative`) and mark the active tab button
 * with data-tab-active. It moves without animation on first paint and on resize.
 */
export function TabIndicator({ activeKey }: { activeKey: string }) {
  const ref = useRef<HTMLSpanElement>(null)
  const [box, setBox] = useState<{ x: number; w: number } | null>(null)
  const [animate, setAnimate] = useState(false)

  useLayoutEffect(() => {
    const bar = ref.current?.parentElement
    if (!bar) return
    const measure = () => {
      const tab = bar.querySelector<HTMLElement>("[data-tab-active='true']")
      setBox(tab ? { x: tab.offsetLeft, w: tab.offsetWidth } : null)
    }
    measure()
    // A resize (not a tab change) repositions without sliding; skip the call observe() makes at once
    let initial = true
    const observer = new ResizeObserver(() => {
      if (initial) return void (initial = false)
      setAnimate(false)
      measure()
    })
    observer.observe(bar)
    return () => observer.disconnect()
  }, [activeKey])

  // Slide only for tab changes after the first placement
  useLayoutEffect(() => {
    if (!box || animate) return
    const id = requestAnimationFrame(() => setAnimate(true))
    return () => cancelAnimationFrame(id)
  }, [box, animate])

  return (
    <span
      ref={ref}
      aria-hidden
      className={`pointer-events-none absolute bottom-0 left-0 h-0.5 w-px rounded-full bg-[#027D3F] ${animate ? "motion-tab-indicator" : ""}`}
      style={{ transform: box ? `translateX(${box.x}px) scaleX(${box.w})` : "scaleX(0)" }}
    />
  )
}
