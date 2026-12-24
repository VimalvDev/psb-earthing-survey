"use client";
import Image from "next/image"
import { useCallback, useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CodeTag } from "@/features/survey/components/form-section";
import { createClient } from "@/lib/supabase/client";
import { visitDateToIso, VISIT_DATE_ERROR } from "@/lib/visit-date";
import { motion, Variants } from "framer-motion";

import { BranchDetailsSection } from "@/features/survey/components/branch-details-section";
import { SurveyorSection } from "@/features/survey/components/surveyor-section";
import {
  EarthingReadingsTable,
  ReadingsData,
} from "@/features/survey/components/earthing-readings-table";
import { ChecklistSection } from "@/features/survey/components/checklist-section";
import {
  OverallStatusSection,
  OverallStatus,
} from "@/features/survey/components/overall-status-section";
import { PhotoCapture } from "@/features/survey/components/photo-capture";
import {
  ManagerSignature,
  ManagerSignatureData,
} from "@/features/survey/components/manager-signature";
import { BadgeStatus } from "@/components/ui/status-badge";
import { useCurrentUser } from "@/lib/hooks/use-current-user";
import { invalidateReportData } from "@/features/records/queries";

// ── Variants ─────────────────────────────────────────────────────────────

// One short fade-and-rise for the form, lightly staggered
const EASE_OUT = [0.22, 1, 0.36, 1] as const;

const containerVariants: Variants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { staggerChildren: 0.05 },
  },
};

const itemVariants: Variants = {
  hidden: { opacity: 0, y: 8 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.35, ease: EASE_OUT },
  },
};

// Display labels for the form state. "Saved" only ever means "nothing changed yet":
// the form has no autosave, so it reads as a draft until it is submitted.
const SAVE_STATE_LABEL = {
  Saved: "Draft",
  "Unsaved changes": "Unsaved changes",
  "Saving...": "Submitting",
} as const;

// ── Helpers ────────────────────────────────────────────────────────────────

// Generate survey ID: PSB-YYYY-XXXXX
function generateSurveyId(): string {
  const year = new Date().getFullYear();
  const rand = Math.random().toString(36).toUpperCase().slice(2, 7);
  return `PSB-${year}-${rand}`;
}

function calcOverallStatus(statuses: BadgeStatus[]): OverallStatus {
  const withValues = statuses.filter((s) => s !== "--");
  if (withValues.some((s) => s === "Fail")) return "Fail";
  return "Pass";
}

// ── Page ───────────────────────────────────────────────────────────────────

export default function NewSurveyPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const supabase = createClient();

  // ── Auth: load logged-in engineer ──────────────────────────────────────
  const { data: currentUser, isLoading: userLoading } = useCurrentUser();
  const [surveyorInfo, setSurveyorInfo] = useState({
    name: "",
    emp_id: "",
    designation: "",
    mobile_number: "",
  });

  useEffect(() => {
    if (!userLoading && currentUser === null) {
      router.push("/login");
    } else if (currentUser) {
      if (currentUser.role === "visitor") {
        router.replace("/dashboard/records");
        return;
      }
      setSurveyorInfo({
        name: currentUser.name ?? "",
        emp_id: currentUser.emp_id ?? "",
        designation: currentUser.designation ?? "",
        mobile_number: currentUser.mobile_number ?? "",
      });
    }
  }, [currentUser, userLoading, router]);

  // ── Form state ─────────────────────────────────────────────────────────

  const [surveyId, setSurveyId] = useState("");
  const [isDirty, setIsDirty] = useState(false);
  const [saveState, setSaveState] = useState<"Saved" | "Saving..." | "Unsaved changes">("Saved");

  useEffect(() => {
    if (isDirty) setSaveState("Unsaved changes");
  }, [isDirty]);

  useEffect(() => {
    setSurveyId(generateSurveyId());
  }, []);

  // Branch details — flat key-value record
  const [branchValues, setBranchValues] = useState<Record<string, string>>({
    survey_type: "annual-audit",
  });

  // Stable callbacks, so the memoized sections skip re-rendering while another one is typed in
  const handleBranchChange = useCallback((field: string, value: string) => {
    setBranchValues((prev) => ({ ...prev, [field]: value }));
    setIsDirty(true);
  }, []);

  // Earthing readings + equipment
  const [readingsData, setReadingsData] = useState<ReadingsData>({
    readings: {
      "EP-1": "229",
      "EP-2": "229",
      "EP-3": "1",
    },
    equipment: [{ make: "WACO", model: "KEW 4105A" }],
  });

  // Reading statuses — updated live by EarthingReadingsTable
  const handleReadingsChange = useCallback((d: ReadingsData) => {
    setReadingsData(d);
    setIsDirty(true);
  }, []);
  const [readingStatuses, setReadingStatuses] = useState<BadgeStatus[]>([]);

  // Checklist
  const [checklist, setChecklist] = useState<Record<string, boolean>>({});

  // Overall status — auto-suggested + manually overrideable
  const [overallStatus, setOverallStatus] = useState<OverallStatus>("Pass");
  const [statusTouched, setStatusTouched] = useState(false);
  const [remarks, setRemarks] = useState("");
  const [nextInspectionDate, setNextInspectionDate] = useState("");

  // When reading statuses change → re-compute suggested overall status
  const suggestedStatus = calcOverallStatus(readingStatuses);
  // Site photo
  const [sitePhoto, setSitePhoto] = useState<Record<string, string>>({});

  // Manager signature
  const [signature, setSignature] = useState<ManagerSignatureData | null>(null);
  // Auto-apply suggestion until the user manually picks a status
  useEffect(() => {
    if (!statusTouched) setOverallStatus(suggestedStatus);
  }, [suggestedStatus, statusTouched]);

  function handleStatusChange(s: OverallStatus) {
    setStatusTouched(true);
    setOverallStatus(s);
  }

  // ── Submit ─────────────────────────────────────────────────────────────

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");

  async function saveData() {
    if (!branchValues.bic) {
      setSubmitError("Branch code is required");
      return;
    }
    if (!overallStatus) {
      setSubmitError("Please set the overall earthing status to submit");
      return;
    }

    const visitDate = visitDateToIso(branchValues.visit_date, new Date());
    if (!visitDate) {
      setSubmitError(VISIT_DATE_ERROR);
      return;
    }

    setSubmitting(true);
    setSaveState("Saving...");
    setSubmitError("");

    const payload = {
      survey_id: surveyId,
      ...branchValues,
      surveyor_name: surveyorInfo.name,
      surveyor_emp_id: surveyorInfo.emp_id,
      surveyor_designation: surveyorInfo.designation,
      surveyor_mobile: surveyorInfo.mobile_number,
      visit_date: visitDate,
      readings: readingsData.readings,
      equipment: readingsData.equipment,
      checklist,
      overall_status: overallStatus,
      remarks,
      next_inspection_date: nextInspectionDate || null,
      site_photo: sitePhoto,
      signature: signature
        ? {
            method: signature.method,
            base64: signature.base64,
            mimeType: signature.mimeType,
          }
        : null,
    };

    try {
      const res = await fetch("/api/surveys", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        // Body may not be JSON (e.g. 413 from the host when the payload is too large)
        const data = await res.json().catch(() => null);
        throw new Error(
          data?.error ??
            (res.status === 413
              ? "Submission is too large (photos/signature). Please retake with a smaller image."
              : `Submission failed (HTTP ${res.status}). Please try again.`)
        );
      }
    } catch (err) {
      setSubmitting(false);
      setSaveState("Unsaved changes");
      setSubmitError(
        err instanceof TypeError
          ? "Network error. Check your connection and try again."
          : err instanceof Error
            ? err.message
            : "Submission failed. Please try again."
      );
      return;
    }

    setSaveState("Saved");
    setIsDirty(false);

    // Invalidate records cache so fresh data (with photos) loads
    // The new report changes lists, counts and the dashboard
    invalidateReportData(queryClient);

    // Optimistic navigation — redirect immediately
    router.push("/dashboard/records");
  }

  // ── Render ─────────────────────────────────────────────────────────────

  if (currentUser?.role === "visitor") {
    return (
      <div className="flex min-h-[60vh] flex-col items-center justify-center gap-2 text-center">
        <p className="text-base font-medium text-foreground">Visitors can’t create surveys</p>
        <p className="text-sm text-muted-foreground">Your account has view-only access to records</p>
      </div>
    );
  }

  return (
    <div className="relative w-full pb-36 sm:pb-24">
      {/* ── Page header ──────────────────────────────────────────────────── */}
      <header className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex flex-col gap-1">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-medium text-foreground md:text-[28px] md:leading-9">New survey</h1>
            {surveyId && <CodeTag>{surveyId}</CodeTag>}
          </div>
          <p className="text-sm text-muted-foreground">
            Earthing inspection report · PSB Pan-India
          </p>
        </div>

        {/* Form state */}
        <div
          role="status"
          className="flex h-8 w-fit items-center gap-2 rounded-md border border-border bg-card px-3 text-sm text-muted-foreground"
        >
          {saveState === "Unsaved changes" && <span aria-hidden className="size-2 rounded-full bg-warning" />}
          {saveState === "Saving..." && <Loader2 className="size-4 animate-spin" strokeWidth={1.5} />}
          {saveState === "Saved" && <span aria-hidden className="size-2 rounded-full bg-input" />}
          {SAVE_STATE_LABEL[saveState]}
        </div>
      </header>

      {/* ── Two-column grid ──────────────────────────────────────────────── */}
      <motion.div
        variants={containerVariants}
        initial="hidden"
        animate="visible"
        className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[1fr_1.2fr] lg:gap-6"
      >
        {/* ═══ LEFT COLUMN ════════════════════════════════════════════════ */}
        <div className="flex flex-col gap-4 lg:sticky lg:top-6 lg:gap-6 lg:self-start">
          <motion.div variants={itemVariants}>
            <BranchDetailsSection
              values={branchValues}
              onChange={handleBranchChange}
            />
          </motion.div>
          <motion.div variants={itemVariants}>
            <SurveyorSection
              values={surveyorInfo}
              onChange={(field, value) => {
                setSurveyorInfo((prev) => ({ ...prev, [field]: value }));
                setIsDirty(true);
              }}
            />
          </motion.div>
        </div>

        {/* ═══ RIGHT COLUMN ═══════════════════════════════════════════════ */}
        <div className="flex flex-col gap-4 lg:gap-6">
          <motion.div variants={itemVariants}>
            <EarthingReadingsTable
              data={readingsData}
              onChange={handleReadingsChange}
              onStatusChange={setReadingStatuses}
            />
          </motion.div>

          {/* <motion.div variants={itemVariants}>
            <ChecklistSection checked={checklist} onChange={setChecklist} />
          </motion.div> */}

          <motion.div variants={itemVariants}>
            <OverallStatusSection
              status={overallStatus}
              remarks={remarks}
              nextInspectionDate={nextInspectionDate}
              autoSuggestedStatus={suggestedStatus}
              onStatusChange={(s) => { handleStatusChange(s); setIsDirty(true); }}
              onRemarksChange={(r) => { setRemarks(r); setIsDirty(true); }}
              onNextDateChange={(d) => { setNextInspectionDate(d); setIsDirty(true); }}
            />
          </motion.div>

          <motion.div variants={itemVariants}>
            <PhotoCapture
              surveyId={surveyId}
              photos={sitePhoto}
              onChange={setSitePhoto}
            />
          </motion.div>

          {/* <motion.div variants={itemVariants}>
            <ManagerSignature signature={signature} onChange={setSignature} />
          </motion.div> */}

          {/* Sticky actions — offset matches the 256px (w-64) sidebar */}
          <div className="fixed inset-x-0 bottom-0 z-20 border-t border-border bg-card/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-sm lg:left-64">
            <div className="mx-auto flex w-full max-w-7xl flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-end sm:px-6 lg:px-8">
              {submitError && (
                <p role="alert" className="text-sm font-medium text-destructive sm:mr-auto">
                  {submitError}
                </p>
              )}
              <div className="flex w-full items-center gap-3 sm:w-auto">
                <Button
                  type="button"
                  variant="ghost"
                  size="lg"
                  onClick={() => router.push("/dashboard/records")}
                  disabled={submitting}
                  className="flex-1 text-muted-foreground sm:flex-none"
                >
                  Cancel
                </Button>
                <Button
                  type="button"
                  size="lg"
                  disabled={submitting}
                  onClick={() => saveData()}
                  className="flex-1 sm:min-w-40 sm:flex-none"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="size-4 animate-spin" strokeWidth={1.5} /> Submitting
                    </>
                  ) : (
                    "Submit survey"
                  )}
                </Button>
              </div>
            </div>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
