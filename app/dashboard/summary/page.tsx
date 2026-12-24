import { redirect } from "next/navigation"

/** Summary moved into the dashboard; old links and bookmarks land there. */
export default function SummaryPage() {
  redirect("/dashboard/overview")
}
