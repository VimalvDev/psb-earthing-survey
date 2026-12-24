"use client"

import { useEffect, useRef, useState } from "react"
import { useQueryClient } from "@tanstack/react-query"
import { FiCheck, FiLoader } from "react-icons/fi"
import { ALL_STATES } from "@/features/summary/states"
import { invalidateReportData } from "@/features/records/queries"
import type { ReportType } from "@/features/records/types"

const EMPTY_BRANCH = { bic: "", branch_name: "", address: "", state: "", district: "", zone: "" }
const input =
  "w-full rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none focus:border-[#027D3F] focus:ring-1 focus:ring-[#027D3F]"
const label = "mb-1 block text-xs font-medium text-gray-500"

/**
 * Adds AMC or New Implementation branches one at a time. The PO details stay filled in after each save,
 * so a whole purchase order can be entered in a row. The server checks the role again.
 */
export function AddBranchDialog({
  type,
  po,
  onClose,
}: {
  type: ReportType
  po?: { po_no: string; po_date: string | null }
  onClose: () => void
}) {
  const queryClient = useQueryClient()
  const [order, setOrder] = useState({ po_no: po?.po_no ?? "", po_date: po?.po_date ?? "" })
  const [branch, setBranch] = useState(EMPTY_BRANCH)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState("")
  const [added, setAdded] = useState<string[]>([])
  const codeRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && !saving && onClose()
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [onClose, saving])

  const set = (key: keyof typeof EMPTY_BRANCH) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setBranch((b) => ({ ...b, [key]: e.target.value }))

  async function save(e: React.FormEvent) {
    e.preventDefault()
    if (saving) return
    setSaving(true)
    setError("")
    try {
      const res = await fetch("/api/branches", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...branch, ...order, report_type: type }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.error || "Could not add the branch. Try again.")
      setAdded((a) => [data.bic, ...a])
      setBranch(EMPTY_BRANCH)
      codeRef.current?.focus()
      await invalidateReportData(queryClient)
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not add the branch. Try again.")
    } finally {
      setSaving(false)
    }
  }

  return (
    <div
      className="fixed inset-0 z-[60] flex items-end justify-center bg-black/40 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      onClick={(e) => e.target === e.currentTarget && !saving && onClose()}
    >
      <form
        role="dialog"
        aria-modal="true"
        aria-labelledby="add-branch-title"
        onSubmit={save}
        className="motion-lift flex max-h-[90dvh] w-full max-w-lg flex-col overflow-y-auto rounded-t-2xl border border-gray-100 bg-white p-6 sm:rounded-2xl"
      >
        <h2 id="add-branch-title" className="text-lg font-bold text-gray-900">
          Add branch
        </h2>
        <p className="mt-0.5 mb-5 text-[13px] text-gray-500">{type === "amc" ? "AMC" : "New Implementation"}. The PO details stay filled in for the next branch.</p>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label htmlFor="ab-po" className={label}>PO number</label>
            <input id="ab-po" required={type === "installation"} value={order.po_no} onChange={(e) => setOrder((o) => ({ ...o, po_no: e.target.value }))} className={input} />
          </div>
          <div>
            <label htmlFor="ab-po-date" className={label}>PO date</label>
            <input id="ab-po-date" type="date" value={order.po_date} onChange={(e) => setOrder((o) => ({ ...o, po_date: e.target.value }))} className={input} />
          </div>
        </div>

        <div className="my-5 h-px bg-gray-100" />

        <div className="flex flex-col gap-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label htmlFor="ab-bic" className={label}>Branch code</label>
              <input
                id="ab-bic"
                ref={codeRef}
                autoFocus
                required
                value={branch.bic}
                onChange={(e) => setBranch((b) => ({ ...b, bic: e.target.value.toUpperCase() }))}
                placeholder="e.g. A0000"
                className={input}
              />
            </div>
            <div>
              <label htmlFor="ab-name" className={label}>Branch name</label>
              <input id="ab-name" value={branch.branch_name} onChange={set("branch_name")} className={input} />
            </div>
          </div>
          <div>
            <label htmlFor="ab-address" className={label}>Address</label>
            <input id="ab-address" required value={branch.address} onChange={set("address")} className={input} />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label htmlFor="ab-state" className={label}>State</label>
              <select id="ab-state" required value={branch.state} onChange={set("state")} className={`${input} bg-white`}>
                <option value="">Choose</option>
                {ALL_STATES.map((s) => (
                  <option key={s.key} value={s.label}>
                    {s.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="ab-district" className={label}>District</label>
              <input id="ab-district" value={branch.district} onChange={set("district")} className={input} />
            </div>
          </div>
          <div>
            <label htmlFor="ab-zone" className={label}>Zone</label>
            <input id="ab-zone" value={branch.zone} onChange={set("zone")} placeholder="e.g. JAIPUR ZO" className={input} />
          </div>
        </div>

        {error && (
          <p role="alert" className="mt-4 text-[13px] text-[#A32D2D]">
            {error}
          </p>
        )}
        {added.length > 0 && !error && (
          <p role="status" className="mt-4 flex items-center gap-1.5 text-[13px] text-[#3B6D11]">
            <FiCheck size={14} /> Added {added.length === 1 ? added[0] : `${added.length} branches (latest ${added[0]})`}. Add another or close.
          </p>
        )}

        <div className="mt-6 flex gap-3">
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="flex-1 rounded-lg bg-gray-100 py-2 text-sm font-medium text-gray-600 transition-colors hover:bg-gray-200 disabled:opacity-60"
          >
            {added.length > 0 ? "Done" : "Cancel"}
          </button>
          <button
            type="submit"
            disabled={saving}
            aria-busy={saving}
            className="flex flex-[1.5] items-center justify-center gap-2 rounded-lg bg-[#027D3F] py-2 text-sm font-semibold text-white transition-colors hover:bg-[#02612f] disabled:opacity-60"
          >
            {saving ? <FiLoader size={14} className="animate-spin" /> : null}
            {saving ? "Adding" : "Add branch"}
          </button>
        </div>
      </form>
    </div>
  )
}
