// PERF-TEMP: timing logs for the speed work. Durations and route patterns only. Delete when done.
export const perfRoute = (path: string) =>
  path
    .replace(/\/dashboard\/records\/[^/?]+/, "/dashboard/records/[id]")
    .replace(/\/states\/[^/?]+/, "/states/[state]")
    .replace(/\/api\/surveys\/[^/?]+/, "/api/surveys/[id]")

export function perfLog(label: string, fields: Record<string, string | number | boolean>) {
  console.log(`[perf] ${label} ${Object.entries(fields).map(([k, v]) => `${k}=${typeof v === "number" ? Math.round(v) : v}`).join(" ")}`)
}
