"use client"

import { CircleCheck, TriangleAlert, Lightbulb } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { FormSection, Field } from "@/features/survey/components/form-section"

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
    label: "Pass",
    icon: CircleCheck,
    pressedClass: "aria-pressed:border-primary aria-pressed:bg-primary/10 aria-pressed:text-primary",
  },
  {
    value: "Fail" as OverallStatus,
    label: "Flagged",
    icon: TriangleAlert,
    pressedClass: "aria-pressed:border-destructive aria-pressed:bg-destructive/10 aria-pressed:text-destructive",
  },
]

const statusLabel = (s: OverallStatus) => (s === "Fail" ? "Flagged" : s)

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
    <FormSection title="Overall earthing status">
      {/* Auto-suggest indicator */}
      {autoSuggestedStatus && autoSuggestedStatus !== status && (
        <div className="flex items-center gap-2 rounded-md border border-border bg-muted px-3 py-2 text-sm text-muted-foreground">
          <Lightbulb className="size-4 shrink-0" strokeWidth={1.5} />
          <span>
            Readings suggest <span className="font-medium text-foreground">{statusLabel(autoSuggestedStatus)}</span>
          </span>
          <Button
            type="button"
            variant="link"
            onClick={() => onStatusChange(autoSuggestedStatus)}
            className="ml-auto h-auto px-0 py-0 text-sm"
          >
            Apply
          </Button>
        </div>
      )}

      {/* Pass / Flagged */}
      <ToggleGroup
        aria-label="Overall earthing status"
        value={status ? [status] : []}
        // Single choice that can't be cleared: ignore an empty selection
        onValueChange={(next) => {
          const picked = next[0] as OverallStatus | undefined
          if (picked) onStatusChange(picked)
        }}
        variant="outline"
        size="lg"
        className="grid w-full grid-cols-2"
      >
        {STATUS_CONFIG.map(({ value, label, icon: Icon, pressedClass }) => (
          <ToggleGroupItem key={value} value={value} className={`w-full gap-2 ${pressedClass}`}>
            <Icon className="size-4" strokeWidth={1.5} />
            {label}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>

      <Field id="survey-remarks" label="Observations and remarks">
        <Textarea
          id="survey-remarks"
          placeholder="Issues found, observations or rectification notes"
          className="resize-none"
          value={remarks}
          onChange={(e) => onRemarksChange(e.target.value)}
        />
      </Field>

      <Field id="survey-next-inspection" label="Next inspection due" className="sm:max-w-56">
        <Input
          id="survey-next-inspection"
          type="date"
          className="font-mono tabular-nums"
          value={nextInspectionDate}
          onChange={(e) => onNextDateChange(e.target.value)}
        />
      </Field>
    </FormSection>
  )
}
