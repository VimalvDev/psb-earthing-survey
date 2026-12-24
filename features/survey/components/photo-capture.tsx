"use client"

import { memo, useRef, useState } from "react"
import { Camera, ImageIcon, Loader2, X } from "lucide-react"
import { FormSection, CodeTag } from "@/features/survey/components/form-section"
import { createClient } from "@/lib/supabase/client"

// ── Types ──────────────────────────────────────────────────────────────────

export interface CapturedPhoto {
  label: "form" | "site" | "other"
  url: string       // Supabase Storage public URL
  previewUrl: string // local blob URL for preview
}

interface PhotoSlot {
  key: "form" | "site" | "other"
  label: string
  hint: string
  required: boolean
}

const SLOTS: PhotoSlot[] = [
  {
    key: "form",
    label: "Form photo",
    hint: "Capture the physical inspection form",
    required: true,
  },
  {
    key: "site",
    label: "Site photo",
    hint: "Capture the earthing site or earth pit area",
    required: false,
  },
  {
    key: "other",
    label: "Additional photo",
    hint: "Any other relevant site evidence",
    required: false,
  },
]

interface PhotoCaptureProps {
  surveyId: string
  photos: Record<string, string>   // { form: url, site: url, other: url }
  // Functional updater so concurrent uploads in different slots don't overwrite each other
  onChange: (update: (prev: Record<string, string>) => Record<string, string>) => void
}

// ── Compression ────────────────────────────────────────────────────────────

async function compressImage(file: File): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    const objectUrl = URL.createObjectURL(file)

    img.onload = () => {
      URL.revokeObjectURL(objectUrl)

      // Target max dimension 1200px, quality 0.75 → ~150-200KB
      const MAX = 1200
      let { width, height } = img

      if (width > MAX || height > MAX) {
        if (width > height) {
          height = Math.round((height * MAX) / width)
          width = MAX
        } else {
          width = Math.round((width * MAX) / height)
          height = MAX
        }
      }

      const canvas = document.createElement("canvas")
      canvas.width = width
      canvas.height = height

      const ctx = canvas.getContext("2d")
      if (!ctx) { reject(new Error("Canvas context unavailable")); return }

      ctx.drawImage(img, 0, 0, width, height)

      canvas.toBlob(
        (blob) => {
          if (blob) resolve(blob)
          else reject(new Error("Compression failed"))
        },
        "image/jpeg",
        0.75
      )
    }

    img.onerror = () => reject(new Error("Image load failed"))
    img.src = objectUrl
  })
}

// ── Component ──────────────────────────────────────────────────────────────

export const PhotoCapture = memo(function PhotoCapture({ surveyId, photos, onChange }: PhotoCaptureProps) {
  const supabase = createClient()
  const inputRefs = useRef<Record<string, HTMLInputElement | null>>({})
  const [uploading, setUploading] = useState<Record<string, boolean>>({})
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [previews, setPreviews] = useState<Record<string, string>>({})
  const [draggedSlot, setDraggedSlot] = useState<string | null>(null)

  async function handleFileChange(
    slot: PhotoSlot,
    e: React.ChangeEvent<HTMLInputElement>
  ) {
    const file = e.target.files?.[0]
    if (!file) return

    // Reset input so same file can be re-selected
    e.target.value = ""

    setErrors((prev) => ({ ...prev, [slot.key]: "" }))
    setUploading((prev) => ({ ...prev, [slot.key]: true }))

    try {
      // Compress
      const compressed = await compressImage(file)

      // Local preview
      const previewUrl = URL.createObjectURL(compressed)
      setPreviews((prev) => ({ ...prev, [slot.key]: previewUrl }))

      // Upload to Supabase Storage
      const path = `${surveyId}/${slot.key}-${Date.now()}.jpg`
      const { error: uploadError } = await supabase.storage
        .from("survey-photos")
        .upload(path, compressed, { contentType: "image/jpeg", upsert: true })

      if (uploadError) throw uploadError

      // Get public URL
      const { data } = supabase.storage
        .from("survey-photos")
        .getPublicUrl(path)

      onChange((prev) => ({ ...prev, [slot.key]: data.publicUrl }))
    } catch (err) {
      setErrors((prev) => ({
        ...prev,
        [slot.key]: "Upload failed. Please try again.",
      }))
      setPreviews((prev) => ({ ...prev, [slot.key]: "" }))
    } finally {
      setUploading((prev) => ({ ...prev, [slot.key]: false }))
    }
  }

  function handleRemove(slot: PhotoSlot) {
    onChange((prev) => {
      const updated = { ...prev }
      delete updated[slot.key]
      return updated
    })
    setPreviews((prev) => {
      const next = { ...prev }
      if (next[slot.key]) URL.revokeObjectURL(next[slot.key])
      delete next[slot.key]
      return next
    })
  }

  return (
    <FormSection
      title="Photos"
      aside={
        <span className="font-mono text-sm text-muted-foreground tabular-nums">
          {Object.keys(photos).length} of 3
        </span>
      }
    >
      <div className="flex flex-col gap-3">
        {SLOTS.map((slot) => {
          const isUploading = uploading[slot.key]
          const preview = previews[slot.key] || photos[slot.key]
          const hasPhoto = !!preview
          const error = errors[slot.key]
          const isDragTarget = draggedSlot === slot.key

          return (
            <div key={slot.key} className="flex flex-col gap-1">
              {hasPhoto ? (
                // ── Preview card ─────────────────────────────────────────
                <div className="relative overflow-hidden rounded-lg border border-border bg-muted">
                  <img
                    src={preview}
                    alt={slot.label}
                    className="h-40 w-full object-cover"
                  />
                  {/* Neutral scrim so the white caption stays readable on any photo */}
                  <div className="absolute inset-0 bg-linear-to-t from-black/55 via-black/10 to-transparent" />
                  <div className="absolute inset-x-0 bottom-0 flex items-center justify-between px-3 py-2">
                    <div className="flex items-center gap-2 text-sm font-medium text-white">
                      <ImageIcon className="size-4 text-white/80" strokeWidth={1.5} />
                      {slot.label}
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRemove(slot)}
                      aria-label={`Remove ${slot.label.toLowerCase()}`}
                      className="flex size-8 items-center justify-center rounded-md bg-black/40 text-white transition-colors duration-150 hover:bg-black/60 focus-visible:ring-2 focus-visible:ring-white focus-visible:outline-none"
                    >
                      <X className="size-4" strokeWidth={1.5} />
                    </button>
                  </div>
                </div>
              ) : (
                // ── Upload button ─────────────────────────────────────────
                <button
                  type="button"
                  disabled={isUploading}
                  onClick={() => inputRefs.current[slot.key]?.click()}
                  onDragOver={(e) => { e.preventDefault(); if (!isUploading) setDraggedSlot(slot.key); }}
                  onDragLeave={(e) => { e.preventDefault(); setDraggedSlot(null); }}
                  onDrop={(e) => {
                    e.preventDefault();
                    setDraggedSlot(null);
                    if (isUploading) return;
                    if (e.dataTransfer.files?.[0]) {
                      handleFileChange(slot, { target: { files: e.dataTransfer.files } } as any);
                    }
                  }}
                  className={`flex w-full items-center gap-3 rounded-lg border border-dashed px-4 py-3 text-left transition-colors duration-150 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none
                    ${isUploading
                      ? "cursor-not-allowed border-input bg-muted"
                      : isDragTarget
                        ? "cursor-pointer border-primary bg-primary/5"
                        : "cursor-pointer border-input hover:border-primary/50 hover:bg-muted"
                    }`}
                >
                  <div className="flex size-10 shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground">
                    {isUploading ? (
                      <Loader2 className="size-4 animate-spin" strokeWidth={1.5} />
                    ) : (
                      <Camera className="size-4" strokeWidth={1.5} />
                    )}
                  </div>
                  <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <span className="text-sm font-medium text-foreground">
                      {isUploading ? "Uploading photo" : isDragTarget ? "Drop photo here" : slot.label}
                    </span>
                    <span className="text-xs text-muted-foreground">{slot.hint}</span>
                  </div>
                  {slot.required && !isUploading && <CodeTag className="shrink-0">Required</CodeTag>}
                </button>
              )}

              {error && (
                <p className="px-1 text-sm text-destructive">{error}</p>
              )}

              <input
                ref={(el) => { inputRefs.current[slot.key] = el }}
                type="file"
                accept="image/*"
                capture="environment"
                className="hidden"
                onChange={(e) => handleFileChange(slot, e)}
              />
            </div>
          )
        })}
      </div>

      <p className="text-xs text-muted-foreground">
        Photos are compressed to about 150–200 KB before upload
      </p>
    </FormSection>
  )
})
