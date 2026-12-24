"use client"

import { useState } from "react"
import type { DashboardStats } from "@/features/dashboard/stats"
import { C, CardHead, fmt, istToday, useGrowOnce } from "@/features/dashboard/components/overview-cards"

const weekday = (ymd: string, style: "short" | "long") =>
  new Date(`${ymd}T00:00:00Z`).toLocaleDateString("en-IN", { weekday: style, timeZone: "UTC" })
const dayMonth = (ymd: string) =>
  new Date(`${ymd}T00:00:00Z`).toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "UTC" })

/** Reports uploaded on each day of the current week, Monday to Sunday. */
export function WeeklyChart({ s }: { s: DashboardStats }) {
  const [active, setActive] = useState<number | null>(null)
  const grow = useGrowOnce()
  const today = istToday()
  const total = s.days.reduce((sum, d) => sum + d.count, 0)
  // Headroom so the count above the tallest bar is never cut off
  const top = Math.max(1, ...s.days.map((d) => d.count)) * 1.2

  return (
    <section className={C.card}>
      <CardHead
        title="This week"
        sub={`${dayMonth(s.days[0].date)} to ${dayMonth(s.days[6].date)}, reports uploaded each day`}
        aside={`${fmt(total)} ${total === 1 ? "report" : "reports"}`}
      />
      <div className="mt-2 flex h-[176px] items-end gap-2 border-b border-gray-200 sm:gap-3">
        {s.days.map((d, i) => {
          const future = d.date > today
          const label = `${weekday(d.date, "long")}, ${dayMonth(d.date)}: ${future ? "not yet" : `${fmt(d.count)} ${d.count === 1 ? "report" : "reports"}`}`
          return (
            <button
              key={d.date}
              type="button"
              aria-label={label}
              onClick={() => setActive(active === i ? null : i)}
              onBlur={() => setActive(null)}
              className={`group relative flex h-full flex-1 flex-col items-center justify-end rounded-t text-xs font-semibold text-gray-700 tabular-nums ${C.focus}`}
            >
              <em
                aria-hidden
                className={`absolute bottom-[calc(100%-44px)] z-[2] rounded-lg bg-gray-900 px-2.5 py-1.5 text-xs font-medium whitespace-nowrap text-white not-italic shadow-[0_4px_12px_rgb(0_0_0/0.15)] group-hover:block group-focus-visible:block ${
                  active === i ? "block" : "hidden"
                } ${i >= 5 ? "right-0" : i <= 1 ? "left-0" : ""}`}
              >
                {label}
              </em>
              {!future && <span aria-hidden className="mb-1">{fmt(d.count)}</span>}
              <i
                aria-hidden
                className={`block w-full max-w-10 rounded-t transition-colors ${grow ? "motion-grow-y" : ""} ${
                  d.date === today ? "bg-[#027D3F]/45" : "bg-[#027D3F] group-hover:bg-[#02612f]"
                }`}
                style={{ height: `${(d.count / top) * 100}%` }}
              />
            </button>
          )
        })}
      </div>
      <div className="flex gap-2 pt-2 text-xs text-gray-500 sm:gap-3">
        {s.days.map((d) => (
          <span key={d.date} className={`flex-1 text-center ${d.date === today ? "font-semibold text-gray-900" : ""}`}>
            {d.date === today ? "Today" : weekday(d.date, "short")}
          </span>
        ))}
      </div>
    </section>
  )
}
