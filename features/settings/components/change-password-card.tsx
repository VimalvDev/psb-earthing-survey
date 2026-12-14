"use client"

import { useState } from "react"
import { FiLock, FiCheck, FiLoader, FiEye, FiEyeOff } from "react-icons/fi"
import { useChangeOwnPassword } from "@/features/settings/hooks"

export function ChangePasswordCard() {
  const changePassword = useChangeOwnPassword()
  const [newPassword, setNewPassword] = useState("")
  const [confirm, setConfirm] = useState("")
  const [showPassword, setShowPassword] = useState(false)
  const [status, setStatus] = useState<"idle" | "success" | "error" | "mismatch">("idle")

  function handleSubmit() {
    setStatus("idle")
    if (newPassword.length < 8) {
      setStatus("error")
      return
    }
    if (newPassword !== confirm) {
      setStatus("mismatch")
      return
    }
    changePassword.mutate(newPassword, {
      onSuccess: () => {
        setStatus("success")
        setNewPassword("")
        setConfirm("")
      },
      onError: () => setStatus("error"),
    })
  }

  return (
    <div className="bg-white border border-gray-200 rounded-2xl p-5">
      <div className="flex items-center gap-2 mb-1">
        <FiLock size={15} className="text-[#027D3F]" />
        <h3 className="font-semibold text-gray-900">Change password</h3>
      </div>
      <p className="text-xs text-gray-400 mb-5">Updates the password for your own account.</p>

      <div className="grid sm:grid-cols-2 gap-3">
        <div className="relative">
          <input
            type={showPassword ? "text" : "password"}
            placeholder="New password (min 8 characters)"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            className="w-full h-11 pl-4 pr-10 text-sm border border-gray-200 rounded-xl bg-gray-50 outline-none transition focus:border-[#027D3F] focus:bg-white focus:ring-2 focus:ring-[#027D3F]/15"
          />
          <button
            type="button"
            onClick={() => setShowPassword(!showPassword)}
            className="absolute right-3.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
          >
            {showPassword ? <FiEyeOff size={15} /> : <FiEye size={15} />}
          </button>
        </div>
        <input
          type={showPassword ? "text" : "password"}
          placeholder="Confirm new password"
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
          className="w-full h-11 px-4 text-sm border border-gray-200 rounded-xl bg-gray-50 outline-none transition focus:border-[#027D3F] focus:bg-white focus:ring-2 focus:ring-[#027D3F]/15"
        />
      </div>

      <div className="flex items-center justify-between mt-4">
        <div>
          {status === "mismatch" && <p className="text-xs text-[#A32D2D]">Passwords don't match.</p>}
          {status === "error" && <p className="text-xs text-[#A32D2D]">Password must be at least 8 characters, or update failed.</p>}
          {status === "success" && <p className="text-xs text-[#3B6D11] flex items-center gap-1"><FiCheck size={13} /> Password updated.</p>}
        </div>
        <button
          onClick={handleSubmit}
          disabled={changePassword.isPending}
          className="h-11 px-5 rounded-xl bg-[#027D3F] hover:bg-[#02612f] text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors disabled:opacity-60 shrink-0"
        >
          {changePassword.isPending ? <FiLoader size={15} className="animate-spin" /> : <FiCheck size={15} />}
          Update Password
        </button>
      </div>
    </div>
  )
}
