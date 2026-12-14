"use client"

import { useRef, useState } from "react"
import { useQueryClient } from "@tanstack/react-query"
import { FiLoader, FiUser } from "react-icons/fi"

export interface Profile {
  name: string
  emp_id: string
  designation: string
  email: string
  mobile_number: string | null
  role: string
  gmail: string | null
}

function Field({ label, value, capitalize, disabled, onChange }: { label: string; value?: string | null; capitalize?: boolean; disabled?: boolean; onChange?: (v: string) => void }) {
  if (disabled || !onChange) {
    return (
      <div>
        <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider">{label}</p>
        <p className={`text-sm text-gray-800 mt-1.5 ${capitalize ? "capitalize" : ""}`}>{value || "—"}</p>
      </div>
    )
  }

  return (
    <div>
      <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-1">{label}</p>
      <input
        type="text"
        value={value || ""}
        onChange={(e) => onChange(e.target.value)}
        className="w-full h-10 px-3 text-sm border border-gray-200 rounded-lg bg-gray-50 outline-none transition focus:border-[#027D3F] focus:bg-white focus:ring-1 focus:ring-[#027D3F]"
      />
    </div>
  )
}

export function ProfileForm({ profile, onChange }: { profile: Profile | null; onChange: (p: Profile) => void }) {
  const queryClient = useQueryClient()
  const [isEditing, setIsEditing] = useState(false)
  // Snapshot taken when editing starts, restored on Cancel
  const savedProfileRef = useRef<Profile | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")

  const initials = profile?.name
    ? profile.name.split(" ").map((p) => p[0]).slice(0, 2).join("").toUpperCase()
    : "--"

  async function handleSave() {
    if (!profile) return
    setLoading(true)
    setError("")

    try {
      const res = await fetch("/api/user/update-profile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: profile.name,
          designation: profile.designation,
          mobile_number: profile.mobile_number,
          gmail: profile.gmail,
        }),
      })

      const data = await res.json()
      if (!res.ok) throw new Error(data.error || "Failed to update profile")

      // Sidebar/header read the cached current user; refresh it with the new details
      queryClient.invalidateQueries({ queryKey: ["current-user"] })
      setIsEditing(false)
    } catch (err: any) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="bg-white border border-gray-200 rounded-2xl p-5">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <FiUser size={15} className="text-[#027D3F]" />
          <h3 className="font-semibold text-gray-900">Your profile</h3>
        </div>
        {!isEditing && (
          <button
            onClick={() => {
              savedProfileRef.current = profile
              setIsEditing(true)
            }}
            className="text-sm font-semibold text-[#027D3F] hover:underline"
          >
            Edit details
          </button>
        )}
      </div>

      <div className="flex items-center gap-4 mb-6">
        <div className="w-12 h-12 rounded-full bg-[#E8F5EE] text-[#027D3F] font-bold flex items-center justify-center shrink-0">
          {initials}
        </div>
        <div className="flex flex-col gap-0.5">
          {isEditing ? (
            <input
              type="text"
              value={profile?.name || ""}
              onChange={(e) => onChange({ ...profile!, name: e.target.value })}
              className="h-8 px-2 text-sm font-medium border border-gray-200 rounded bg-gray-50 outline-none focus:border-[#027D3F]"
            />
          ) : (
            <p className="font-medium text-gray-900">{profile?.name ?? "—"}</p>
          )}
          <p className="text-xs text-gray-400">{profile?.email ?? "—"}</p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-y-5 gap-x-4 pt-5 border-t border-gray-100">
        <Field label="Employee ID" value={profile?.emp_id} disabled />
        <Field label="Role" value={profile?.role} capitalize disabled />
        <Field
          label="Designation"
          value={profile?.designation}
          disabled={!isEditing}
          onChange={(v) => onChange({ ...profile!, designation: v })}
        />
        <Field
          label="Mobile"
          value={profile?.mobile_number}
          disabled={!isEditing}
          onChange={(v) => onChange({ ...profile!, mobile_number: v })}
        />
        <div className="col-span-2 sm:col-span-1">
          <Field
            label="Personal Gmail"
            value={profile?.gmail}
            disabled={!isEditing}
            onChange={(v) => onChange({ ...profile!, gmail: v })}
          />
          {isEditing && (
            <p className="text-[10px] text-gray-400 mt-1">
              Adding a Gmail enables you to receive password reset links here.
            </p>
          )}
        </div>
      </div>

      {isEditing && (
        <div className="mt-6 pt-5 border-t border-gray-100 flex items-center justify-between">
          {error ? <p className="text-xs text-[#D81F26]">{error}</p> : <div />}
          <div className="flex gap-2">
            <button
              onClick={() => {
                if (savedProfileRef.current) onChange(savedProfileRef.current)
                setError("")
                setIsEditing(false)
              }}
              className="px-4 py-2 rounded-xl text-sm font-medium text-gray-600 hover:bg-gray-50"
            >
              Cancel
            </button>
            <button
              onClick={handleSave}
              disabled={loading}
              className="px-4 py-2 rounded-xl bg-[#027D3F] hover:bg-[#02612f] text-white font-semibold text-sm flex items-center gap-2 disabled:opacity-60"
            >
              {loading ? <FiLoader size={14} className="animate-spin" /> : "Save Changes"}
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
