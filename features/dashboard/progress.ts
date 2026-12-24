export interface ProgressBranch {
  id: string
  bic: string
  branch_name: string | null
  state: string | null
  district: string | null
  po_no: string | null
  po_date: string | null
}

export interface ProgressSurvey {
  branch_id: string
  survey_id: string
  created_at: string
}

export interface ProgressRow extends ProgressBranch {
  /** The branch's report for the selected year; undefined while it is pending */
  survey?: ProgressSurvey
  uploadedToday: boolean
}

export type ProgressView = "all" | "done" | "pending" | "today"

/** Midnight on the user's own clock, so "today" doesn't start at 05:30 in India. */
export function startOfToday(now = new Date()): Date {
  return new Date(now.getFullYear(), now.getMonth(), now.getDate())
}

export function buildProgress(branches: ProgressBranch[], surveys: ProgressSurvey[], now = new Date()): ProgressRow[] {
  const surveyByBranch = new Map(surveys.map((s) => [s.branch_id, s]))
  const today = startOfToday(now)
  return branches.map((branch) => {
    const survey = surveyByBranch.get(branch.id)
    return { ...branch, survey, uploadedToday: !!survey && new Date(survey.created_at) >= today }
  })
}

export function inView(row: ProgressRow, view: ProgressView): boolean {
  if (view === "done") return !!row.survey
  if (view === "pending") return !row.survey
  if (view === "today") return row.uploadedToday
  return true
}

export type PurchaseOrder = Pick<ProgressBranch, "po_no" | "po_date">

/** One entry per PO number, in the order given. */
export function distinctPurchaseOrders(rows: PurchaseOrder[]): PurchaseOrder[] {
  const seen = new Set<string | null>()
  return rows.filter((row) => row.po_no && !seen.has(row.po_no) && seen.add(row.po_no))
}
