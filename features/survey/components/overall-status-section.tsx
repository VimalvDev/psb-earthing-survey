"use client"

import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { FiCheckCircle, FiAlertTriangle, FiXCircle } from "react-icons/fi"
import { SectionHeading } from "@/components/ui/section-heading"

export type OverallStatus = "Pass" | "Fail" | ""

interface OverallStatusSectionProps {
  status: OverallStatus
  remarks: string
  nextInspectionDate: string
  autoSuggestedStatus: OverallStatus
  onStatusChange: (s: OverallStatus) => void
  onRemarksChange: (r: string) => void
  onNextDateChange: (d: string) => void
}

const STATUS_CONFIG = [
  {
    value: "Pass" as OverallStatus,
    icon: FiCheckCircle,
    activeClass: "bg-[#027D3F]/10 border-[#027D3F] text-[#027D3F]",
    hoverClass: "hover:bg-[#027D3F]/10 hover:border-[#027D3F] hover:text-[#027D3F]",
  },
  {
    value: "Fail" as OverallStatus,
    label: "Flagged",
    icon: FiAlertTriangle,
    activeClass: "bg-red-50 border-red-200 text-red-600",
    hoverClass: "hover:bg-red-50 hover:border-red-300 hover:text-red-700",
  },
]

export function OverallStatusSection({
  status,
  remarks,
  nextInspectionDate,
  autoSuggestedStatus,
  onStatusChange,
  onRemarksChange,
  onNextDateChange,
}: OverallStatusSectionProps) {
  return (
    <section className="bg-white border border-gray-200 rounded-xl p-4 md:p-5">
      <SectionHeading>Overall Earthing Status</SectionHeading>

      {/* Auto-suggest indicator */}
      {autoSuggestedStatus && autoSuggestedStatus !== status && (
        <div className="mb-3 flex items-center gap-2 text-[10px] text-gray-500 bg-gray-50 border border-gray-100 rounded-lg px-2.5 py-1.5">
          <FiAlertTriangle size={10} className="text-[#8A9C08] shrink-0" />
          Suggested:{" "}
          <strong className="text-gray-700">{autoSuggestedStatus === "Fail" ? "Flagged" : autoSuggestedStatus}</strong>
          <button
            type="button"
            onClick={() => onStatusChange(autoSuggestedStatus)}
            className="ml-auto text-[#027D3F] font-semibold hover:underline whitespace-nowrap"
          >
            Apply
          </button>
        </div>
      )}

      {/* Pass / Partial / Fail toggle */}
      <div className="flex gap-2 mb-4">
        {STATUS_CONFIG.map(({ value, label, icon: Icon, activeClass, hoverClass }) => {
          const isActive = status === value
          return (
            <button
              key={value}
              type="button"
              onClick={() => onStatusChange(value)}
              className={`flex-1 flex items-center justify-center gap-1.5 text-[13px] h-9 rounded-lg border font-semibold transition-all duration-150 outline-none
                ${isActive
                  ? activeClass
                  : `bg-white border-gray-200 text-gray-500 hover:border-gray-300 hover:text-gray-700 hover:bg-gray-50`
                }`}
            >
              <Icon size={14} />
              {label || value}
            </button>
          )
        })}
      </div>

      {/* Observations */}
      <div className="flex flex-col gap-1.5 mb-3">
        <Label className="text-[13px] font-semibold text-gray-700">Observations / Remarks</Label>
        <Textarea
          placeholder="Issues, observations, or rectification notes..."
          className="min-h-[80px] text-sm resize-none bg-gray-50 border-gray-200 focus-visible:ring-0 placeholder:text-sm"
          value={remarks}
          onChange={(e) => onRemarksChange(e.target.value)}
        />
      </div>

      {/* Next Inspection Due */}
      <div className="flex flex-col gap-1.5 max-w-[200px]">
        <Label className="text-[13px] font-semibold text-gray-700">Next Inspection Due</Label>
        <Input
          type="date"
          className="h-9 text-sm"
          value={nextInspectionDate}
          onChange={(e) => onNextDateChange(e.target.value)}
        />
      </div>
    </section>
  )
}