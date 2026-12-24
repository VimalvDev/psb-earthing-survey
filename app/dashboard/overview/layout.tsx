"use client"

import { useEffect } from "react"
import { useRouter } from "next/navigation"
import { useCurrentUser } from "@/lib/hooks/use-current-user"

/** Visitors have never been shown coverage numbers; they start on Records. */
export default function OverviewLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter()
  const { data: user } = useCurrentUser()
  const isVisitor = user?.role === "visitor"

  useEffect(() => {
    if (isVisitor) router.replace("/dashboard/records")
  }, [isVisitor, router])

  return isVisitor ? null : children
}
