"use client"

import { Input } from "@/components/ui/input"
import { Field, CodeTag } from "@/features/survey/components/form-section"

interface LockedInputProps {
  id: string
  label: string
  placeholder: string
  value?: string
  onChange?: (value: string) => void
}

export function LockedInput({ id, label, placeholder, value, onChange }: LockedInputProps) {
  return (
    <Field id={id} label={label} aside={!onChange ? <CodeTag>Auto-filled</CodeTag> : undefined}>
      <Input
        id={id}
        placeholder={placeholder}
        value={value ?? ""}
        readOnly={!onChange}
        onChange={onChange ? (e) => onChange(e.target.value) : undefined}
        className={!onChange ? "bg-muted focus-visible:ring-0" : undefined}
      />
    </Field>
  )
}
