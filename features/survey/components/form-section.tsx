"use client"

import { Card } from "@/components/ui/card"
import { Label } from "@/components/ui/label"
import { cn } from "@/lib/utils"

/** One survey card: sentence-case title, optional right-side meta, then its fields. */
export function FormSection({
  title,
  aside,
  children,
  className,
}: {
  title: string
  aside?: React.ReactNode
  children: React.ReactNode
  className?: string
}) {
  return (
    <Card className={cn("gap-5 px-5 py-5 md:px-6 md:py-6", className)}>
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-base font-medium text-foreground">{title}</h2>
        {aside}
      </div>
      {children}
    </Card>
  )
}

/** A label tied to its control by id, with optional extra content (hints, errors) below. */
export function Field({
  id,
  label,
  aside,
  children,
  className,
}: {
  id: string
  label: string
  aside?: React.ReactNode
  children: React.ReactNode
  className?: string
}) {
  return (
    <div className={cn("flex min-w-0 flex-col gap-2", className)}>
      <div className="flex items-center justify-between gap-2">
        <Label htmlFor={id}>{label}</Label>
        {aside}
      </div>
      {children}
    </div>
  )
}

/** Mono inspection tag for codes: pit IDs, survey ID, auto-filled marker. */
export function CodeTag({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex h-6 items-center rounded-md border border-border bg-muted px-2 font-mono text-xs text-muted-foreground tabular-nums",
        className
      )}
    >
      {children}
    </span>
  )
}
