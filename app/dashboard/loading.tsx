import { DashboardSkeleton } from "@/components/app/route-skeletons"

// Fallback for any dashboard route without its own skeleton
export default function Loading() {
  return <DashboardSkeleton />
}
