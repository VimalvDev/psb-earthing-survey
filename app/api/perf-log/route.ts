// PERF-TEMP: receives browser timings from components/app/perf-probe.tsx. Delete when done.
import { NextRequest, NextResponse } from "next/server"
import { perfLog, perfRoute } from "@/lib/perf-log"

export async function POST(req: NextRequest) {
  const b = await req.json().catch(() => null)
  if (!b || typeof b.path !== "string") return NextResponse.json({}, { status: 400 })
  const num = (v: unknown) => (typeof v === "number" && isFinite(v) ? v : -1)
  perfLog("browser", {
    page: perfRoute(b.path),
    kind: b.kind === "load" ? "load" : "nav",
    visit: b.visit === "return" ? "return" : "first",
    firstChangeMs: num(b.firstChange),
    fullContentMs: num(b.fullContent),
    requests: num(b.requests),
    kB: num(b.bytes) / 1024,
    slowestMs: num(b.slowestMs),
    slowest: perfRoute(String(b.slowest ?? "-")).slice(0, 80),
  })
  return NextResponse.json({})
}
