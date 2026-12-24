"use client"

import { useState } from "react"
import { useCurrentUser } from "@/lib/hooks/use-current-user"
import { ProfileForm, type Profile } from "@/features/settings/components/profile-form"
import { ChangePasswordCard } from "@/features/settings/components/change-password-card"

export default function SettingsPage() {
  // The signed-in user's profile is already cached by the layout; edits are kept locally until saved
  const { data: user } = useCurrentUser()
  const [edited, setEdited] = useState<Profile | null>(null)
  const profile: Profile | null =
    edited ??
    (user
      ? {
          name: user.name,
          emp_id: user.emp_id,
          designation: user.designation,
          email: user.profile_email,
          mobile_number: user.mobile_number ?? null,
          role: user.role,
          gmail: user.gmail ?? null,
        }
      : null)
  const setProfile = setEdited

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
