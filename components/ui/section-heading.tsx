"use client"

export function SectionHeading({ children, aside }: { children: React.ReactNode; aside?: React.ReactNode }) {
  return (
    <div className="mb-5 flex items-baseline justify-between gap-3">
      <h2 className="text-base font-medium text-foreground">{children}</h2>
      {aside}
    </div>
  )
}
