"use client"

import { useEffect, useState } from "react"
import { createClient } from "@/lib/supabase/client"
import { ProfileForm, type Profile } from "@/features/settings/components/profile-form"
import { ChangePasswordCard } from "@/features/settings/components/change-password-card"

export default function SettingsPage() {
  const supabase = createClient()
  const [profile, setProfile] = useState<Profile | null>(null)

  useEffect(() => {
    async function load() {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user?.email) return
      const { data } = await supabase
        .from("engineers")
        .select("name, emp_id, designation, email, mobile_number, role, gmail")
        .or(`email.eq.${user.email},gmail.eq.${user.email}`)
        .single()
      if (data) setProfile(data)
    }
    load()
  }, [])

  const initials = profile?.name
    ? profile.name.split(" ").map((p) => p[0]).slice(0, 2).join("").toUpperCase()
    : "--"

  return (
    <div className="max-w-2xl mx-auto px-4 sm:px-6 py-6 flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Settings</h1>
        <p className="text-sm text-gray-500 mt-1">Manage your profile and account security.</p>
      </div>

      {/* Profile card */}
      <ProfileForm profile={profile} onChange={setProfile} />

      <ChangePasswordCard />
    </div>
  )
}
