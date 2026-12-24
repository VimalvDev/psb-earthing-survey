"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import Link from "next/link"
import type { DashboardStats, StateRow } from "@/features/dashboard/stats"
import { stateSlug } from "@/features/dashboard/use-dashboard"

// Dashboard bars grow in once per visit to the app; coming back to the dashboard shows them at once
let barsGrown = false
export function useGrowOnce() {
  const [grow] = useState(() => !barsGrown)
  useEffect(() => {
    barsGrown = true
  }, [])
  return grow
}

// The app's own look (Summary, Records): gray text, #027D3F, rounded-xl cards with a ruled header
export const C = {
  card: "rounded-xl border border-gray-200 bg-white p-5 sm:p-6",
  btn: "inline-flex h-10 items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-gray-200 bg-white px-4 text-sm font-semibold text-gray-700 outline-none transition-colors hover:border-[#027D3F] hover:text-[#027D3F] focus-visible:ring-2 focus-visible:ring-[#027D3F] disabled:opacity-50",
  focus: "outline-none focus-visible:ring-2 focus-visible:ring-[#027D3F]",
}

export const fmt = (n: number) => n.toLocaleString("en-IN")
const ymd = (s: string) => new Date(`${s}T00:00:00Z`)
export const shortDate = (s: string, year = false) =>
  ymd(s).toLocaleDateString("en-IN", { day: "numeric", month: "short", ...(year && { year: "numeric" }), timeZone: "UTC" })
/** Today's YYYY-MM-DD on the India clock. */
export const istToday = () => new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" })

export type Opener = (list: { kind: "pending"; title: string }, from: HTMLElement) => void

export function CardHead({ title, sub, aside }: { title: string; sub?: string; aside?: React.ReactNode }) {
  return (
    <div className="mb-4 flex flex-wrap items-end justify-between gap-x-4 gap-y-1 border-b border-gray-100 pb-4">
      <div>
        <h2 className="text-lg font-semibold text-gray-900">{title}</h2>
        {sub && <p className="mt-0.5 text-[13px] text-gray-500">{sub}</p>}
      </div>
      {aside && <span className="text-[13px] font-semibold text-gray-600">{aside}</span>}
    </div>
  )
}

export function ProgressSection({ s }: { s: Pick<DashboardStats, "total" | "done" | "pending" | "today" | "deadline" | "daysLeft"> }) {
  const percent = s.total ? (s.done / s.total) * 100 : 0 // a list with no branches yet shows 0 / 0
  const grow = useGrowOnce()
  const facts: [string, string][] = [
    [fmt(s.today), "uploaded today"],
    s.daysLeft < 0
      ? ["Deadline passed", `${shortDate(s.deadline, true)}, ${fmt(-s.daysLeft)} days ago`]
      : [`${fmt(s.daysLeft)} ${s.daysLeft === 1 ? "day" : "days"}`, `to ${shortDate(s.deadline, true)}`],
  ]

  return (
    <section className={C.card}>
      <CardHead title="Progress" sub="Branches with a report this year" aside={`${percent.toFixed(1)}% complete`} />
      <p className="text-4xl font-bold tracking-tight text-gray-900 tabular-nums">
        {fmt(s.done)}
        <span className="text-xl font-semibold text-gray-400"> / {fmt(s.total)}</span>
      </p>
      <div className="mt-4 mb-3 h-2 overflow-hidden rounded-full bg-[#027D3F]/10" aria-hidden>
        <div className={`h-full rounded-full bg-[#027D3F] ${grow ? "motion-grow-x" : ""}`} style={{ width: `${percent}%` }} />
      </div>
      <div className="flex flex-wrap gap-x-5 gap-y-1 text-[13px] text-gray-500">
        <span className="inline-flex items-center gap-1.5">
          <i className="size-2 rounded-full bg-[#027D3F]" />
          <span className="font-semibold text-gray-900 tabular-nums">{fmt(s.done)}</span> done
        </span>
        <span className="inline-flex items-center gap-1.5">
          <i className="size-2 rounded-full bg-[#027D3F]/20" />
          <span className="font-semibold text-gray-900 tabular-nums">{fmt(s.pending)}</span> pending
        </span>
      </div>
      <dl className="mt-5 grid grid-cols-1 gap-3 border-t border-gray-100 pt-4 sm:grid-cols-2">
        {facts.map(([value, label]) => (
          <div key={label} className="flex items-baseline justify-between gap-3 sm:flex-col sm:justify-start sm:gap-0.5">
            <dt className="order-2 text-[13px] text-gray-500">{label}</dt>
            <dd className="order-1 text-base font-semibold text-gray-900 tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  )
}

export function StatesSection({ states, type, year }: { states: StateRow[]; type: string; year: string }) {
  const [all, setAll] = useState(false)
  const grow = useGrowOnce()
  const router = useRouter()
  const href = (key: string) => `/dashboard/overview/states/${stateSlug(key)}?type=${type}&year=${year}`
  const shown = all ? states : states.slice(0, 10)

  return (
    <section className={C.card}>
      <CardHead title="States" sub="Most branches left to visit first. Open a state to see its reports." />
      <div className="overflow-x-auto">
        <table className="w-full text-left text-[13px] whitespace-nowrap">
          <thead className="border-b border-gray-200 text-gray-500">
            <tr className="[&>th]:px-3 [&>th]:py-2.5 [&>th]:font-semibold">
              <th>State</th>
              <th className="text-right">Left</th>
              <th className="text-right">Done</th>
              <th className="text-right max-sm:hidden">Total</th>
              <th className="w-[40%] max-sm:w-auto">Progress</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100 text-gray-700">
            {shown.map((st) => {
              const pct = (st.done / st.total) * 100
              return (
                <tr
                  key={st.key}
                  className="cursor-pointer transition-colors hover:bg-gray-50 [&>td]:px-3 [&>td]:py-2.5"
                  onClick={() => router.push(href(st.key))}
                >
                  <td>
                    {/* The link is the keyboard and screen reader target; the row click is a mouse shortcut */}
                    <Link
                      href={href(st.key)}
                      onClick={(e) => e.stopPropagation()}
                      className={`rounded font-semibold text-gray-900 hover:text-[#027D3F] ${C.focus}`}
                    >
                      {st.label}
                    </Link>
                  </td>
                  <td className="text-right font-semibold text-gray-900 tabular-nums">{fmt(st.pending)}</td>
                  <td className="text-right tabular-nums">{fmt(st.done)}</td>
                  <td className="text-right tabular-nums max-sm:hidden">{fmt(st.total)}</td>
                  <td>
                    <div className="flex items-center gap-3">
                      <div className="h-1.5 min-w-16 flex-1 overflow-hidden rounded-full bg-[#027D3F]/10">
                        <div className={`h-full rounded-full bg-[#027D3F] ${grow ? "motion-grow-x" : ""}`} style={{ width: `${pct}%` }} />
                      </div>
                      <span className="w-10 text-right text-gray-500 tabular-nums max-sm:hidden">{Math.round(pct)}%</span>
                    </div>
                  </td>
                </tr>
              )
            })}
            {states.length === 0 && (
              <tr>
                <td colSpan={5} className="px-3 py-6 text-center text-gray-500">
                  No branches added yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      {states.length > 10 && (
        <button type="button" className={`${C.btn} mt-4`} onClick={() => setAll(!all)}>
          {all ? "Show fewer" : `Show all ${states.length} states`}
        </button>
      )}
    </section>
  )
}

/** A card's frame with its title while its numbers load, so the page keeps its shape. */
export function CardSkeleton({ title, rows }: { title: string; rows: number }) {
  return (
    <section aria-busy="true" aria-label={`Loading ${title}`} className={C.card}>
      <CardHead title={title} />
      <div className="flex animate-pulse flex-col gap-3">
        <div className="h-9 w-40 rounded-md bg-gray-100" />
        {Array.from({ length: rows }, (_, i) => (
          <div key={i} className="h-4 rounded bg-gray-100" style={{ width: `${90 - (i % 3) * 15}%` }} />
        ))}
      </div>
    </section>
  )
}
