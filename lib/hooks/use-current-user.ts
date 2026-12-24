import { useQuery } from "@tanstack/react-query"
import { createClient } from "@/lib/supabase/client"

export interface LoggedInUser {
  name: string
  emp_id: string
  designation: string
  email: string
  role: "admin" | "manager" | "engineer" | "visitor"
  mobile_number?: string
  allowed_years?: string[]
  gmail?: string | null
  /** The profile's own email, which can differ from the email used to sign in */
  profile_email: string
}

export function useCurrentUser() {
  return useQuery({
    queryKey: ["current-user"],
    queryFn: async (): Promise<LoggedInUser | null> => {
      const supabase = createClient()
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return null

      const { data, error } = await supabase
        .from("engineers")
        .select("name, emp_id, designation, email, role, mobile_number, allowed_years, gmail")
        .or(`email.eq.${user.email},gmail.eq.${user.email}`)
        .single()
      
      if (error || !data) return null
      return { ...data, profile_email: data.email, email: user.email ?? "" } as LoggedInUser
    },
    // Role and year changes show within 10 minutes; the server checks them on every request anyway
    staleTime: 10 * 60 * 1000,
    gcTime: 30 * 60 * 1000,
  })
}
