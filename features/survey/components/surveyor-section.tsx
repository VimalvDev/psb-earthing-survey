"use client"

import { useEffect, useMemo, useState } from "react"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { FormSection, Field } from "@/features/survey/components/form-section"
import { createClient } from "@/lib/supabase/client"

interface SurveyorSectionProps {
  values: {
    name: string
    emp_id: string
    designation: string
    mobile_number: string
  }
  onChange: (field: string, value: string) => void
}

export function SurveyorSection({ values, onChange }: SurveyorSectionProps) {
  const [engineers, setEngineers] = useState<any[]>([])
  const [dropdownValue, setDropdownValue] = useState<string>("")
  const supabase = createClient()

  useEffect(() => {
    async function loadEngineers() {
      const { data } = await supabase.from("engineers").select("*")
      if (data) {
        setEngineers(data)
      }
    }
    loadEngineers()
  }, [])

  // Sync dropdown with values.name on mount or when engineers load
  useEffect(() => {
    if (!values.name) {
      // Keep "Other" open while the manual name is still empty
      setDropdownValue((prev) => (prev === "Other" ? prev : ""))
      return
    }
    const exists = engineers.find((e) => e.name === values.name)
    if (exists) {
      setDropdownValue(exists.name)
    } else if (engineers.length > 0) {
      // If name exists but not in DB list, assume it's "Other"
      setDropdownValue("Other")
    }
  }, [values.name, engineers])

  // value → label map so the trigger shows the label (Base UI Select needs `items`)
  const surveyorItems = useMemo(() => {
    const items: Record<string, string> = {}
    for (const eng of engineers) if (eng.name) items[eng.name] = eng.name
    items.Other = "Other (manual entry)"
    return items
  }, [engineers])

  function handleDropdownChange(val: string) {
    setDropdownValue(val)

    if (val === "Other") {
      onChange("name", "")
      onChange("emp_id", "")
      onChange("designation", "")
      onChange("mobile_number", "")
      onChange("email", "")
    } else if (val === "") {
      onChange("name", "")
      onChange("emp_id", "")
      onChange("designation", "")
      onChange("mobile_number", "")
      onChange("email", "")
    } else {
      const eng = engineers.find((eng) => eng.name === val)
      if (eng) {
        onChange("name", eng.name || "")
        onChange("emp_id", eng.emp_id || "")
        onChange("designation", eng.designation || "")
        onChange("mobile_number", eng.mobile_number || "")
        onChange("email", eng.gmail || eng.email || "")
      }
    }
  }

  return (
    <FormSection title="Surveyor">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field id="surveyor-name" label="Surveyor name" className="sm:col-span-2">
          <Select
            items={surveyorItems}
            value={dropdownValue || null}
            onValueChange={(v) => handleDropdownChange((v as string | null) ?? "")}
          >
            <SelectTrigger id="surveyor-name" className="w-full">
              <SelectValue placeholder="Select surveyor" />
            </SelectTrigger>
            <SelectContent>
              {engineers.map((eng, idx) => (
                <SelectItem key={eng.emp_id || idx} value={eng.name}>
                  {eng.name}
                </SelectItem>
              ))}
              <SelectItem value="Other">Other (manual entry)</SelectItem>
            </SelectContent>
          </Select>
          {dropdownValue === "Other" && (
            <Input
              aria-label="Surveyor name (manual entry)"
              value={values.name}
              onChange={(e) => onChange("name", e.target.value)}
              placeholder="Full name"
              autoComplete="off"
            />
          )}
        </Field>

        <Field id="surveyor-emp-id" label="Employee ID">
          <Input
            id="surveyor-emp-id"
            value={values.emp_id}
            onChange={(e) => onChange("emp_id", e.target.value)}
            placeholder="Employee ID"
            autoComplete="off"
            className="font-mono tabular-nums placeholder:font-sans"
          />
        </Field>

        <Field id="surveyor-designation" label="Designation">
          <Input
            id="surveyor-designation"
            value={values.designation}
            onChange={(e) => onChange("designation", e.target.value)}
            placeholder="Designation"
          />
        </Field>

        <Field id="surveyor-mobile" label="Mobile number" className="sm:col-span-2">
          <Input
            id="surveyor-mobile"
            type="tel"
            inputMode="tel"
            value={values.mobile_number}
            onChange={(e) => onChange("mobile_number", e.target.value)}
            placeholder="Mobile number"
            className="font-mono tabular-nums placeholder:font-sans"
          />
        </Field>
      </div>
    </FormSection>
  )
}
