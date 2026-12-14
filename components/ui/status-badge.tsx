"use client"

import { Badge } from "@/components/ui/badge"
import { cn } from "@/lib/utils"

// Earthing readings are in volts:
//   EP-1 (P/N) and EP-2 (P/E): pass when 200–270 V
//   EP-3 (E/N) and EP-4 (lightning arrester): pass when ≤ 5 V
//   empty / not a number → "--" (no reading entered)
const LINE_VOLTAGE = { min: 200, max: 270 }
const EARTH_VOLTAGE_MAX = 5
const LINE_PITS = ["EP-1", "EP-2"]

export type BadgeStatus = "--" | "Pass" | "Fail"

export function getStatus(value: string, epId?: string): BadgeStatus {
  const num = parseFloat(value)
  if (value === "" || isNaN(num)) return "--"

  if (epId && LINE_PITS.includes(epId)) {
    return num >= LINE_VOLTAGE.min && num <= LINE_VOLTAGE.max ? "Pass" : "Fail"
  }
  return num <= EARTH_VOLTAGE_MAX ? "Pass" : "Fail"
}

/** Human-readable passing range for a pit, from the same thresholds getStatus uses. */
export function getPassRange(epId: string): string {
  return LINE_PITS.includes(epId)
    ? `${LINE_VOLTAGE.min}–${LINE_VOLTAGE.max} V`
    : `≤ ${EARTH_VOLTAGE_MAX} V`
}

const styles: Record<BadgeStatus, string> = {
  "--": "bg-muted text-muted-foreground",
  Pass: "bg-primary/10 text-primary",
  Fail: "bg-destructive/10 text-destructive",
}

const labels: Record<BadgeStatus, string> = {
  "--": "No reading",
  Pass: "Pass",
  Fail: "Flagged",
}

export function StatusBadge({ status = "--", className }: { status?: BadgeStatus; className?: string }) {
  return (
    <Badge className={cn("h-6 min-w-20 gap-1.5 px-2", styles[status], className)}>
      {status !== "--" && <span aria-hidden className="size-1.5 rounded-full bg-current" />}
      {labels[status]}
    </Badge>
  )
}
