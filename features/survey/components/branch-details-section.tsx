"use client";

import { Input } from "@/components/ui/input";
import { memo, useState, useRef } from "react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { CircleAlert, Loader2, Minus, Plus, TriangleAlert } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { LockedInput } from "@/components/ui/locked-input";
import { FormSection, Field, CodeTag } from "@/features/survey/components/form-section";
import { SURVEY_TYPES } from "@/features/survey/survey-types";
import { createClient } from "@/lib/supabase/client";
import { formatDate, REPORT_TYPE_LABELS, ReportType } from "@/features/records/types";
import { formatVisitDateInput } from "@/lib/visit-date";

interface BranchData {
  bic: string;
  branch_name: string;
  zone: string;
  district: string;
  state: string;
  address: string;
  report_type: ReportType;
  po_no: string | null;
  po_date: string | null;
}

interface BranchDetailsSectionProps {
  onChange: (field: string, value: string) => void;
  values: Record<string, string>;
  /** Row id of the report being edited, so it isn't reported as its own duplicate */
  currentSurveyId?: string;
}

export const BranchDetailsSection = memo(function BranchDetailsSection({ onChange, values, currentSurveyId }: BranchDetailsSectionProps) {
  const [existingSurveys, setExistingSurveys] = useState<any[]>([]);
  const [branch, setBranch] = useState<BranchData | null>(null);
  const [loading, setLoading] = useState(false);
  const [notFound, setNotFound] = useState(false);
  const [showSecondPhone, setShowSecondPhone] = useState(!!values.phone_no_alt);
  const debounceRef = useRef<NodeJS.Timeout | null>(null);
  const latestLookupRef = useRef(0);

  const supabase = createClient();

  async function fetchBranchByCode(code: string) {
    if (!code || code.length < 3) {
      latestLookupRef.current++; // cancel any in-flight lookup for a longer code
      setLoading(false);
      setExistingSurveys([]);
      setBranch(null);
      return;
    }
    // Only the newest lookup may update the form; slower earlier responses are dropped
    const lookupId = ++latestLookupRef.current;
    setLoading(true);
    setNotFound(false);

    // Escape LIKE wildcards so "A0_1" can't match other branch codes
    const pattern = code.replace(/[\\%_]/g, (c) => `\\${c}`);

    // Fetch branch info — only the fields this component needs
    const { data, error } = await supabase
      .from("branches")
      .select("bic, branch_name, zone, district, state, address, report_type, po_no, po_date")
      .ilike("bic", pattern)
      .single();

    // Check for existing surveys
    const { data: surveysData } = await supabase
      .from("surveys")
      .select("id, visit_date")
      .ilike("bic", pattern)
      .order("created_at", { ascending: false });

    if (lookupId !== latestLookupRef.current) return;

    setExistingSurveys((surveysData ?? []).filter((s) => s.id !== currentSurveyId));

    setLoading(false);
    setBranch(data as BranchData | null);

    if (error || !data) {
      setNotFound(true);
      ["branch_name", "zone", "district", "state", "address"].forEach(
        (f) => onChange(f, "")
      );
      return;
    }

    const branch = data as BranchData;
    onChange("branch_name", branch.branch_name);
    onChange("zone", branch.zone);
    onChange("district", branch.district);
    onChange("state", branch.state);
    onChange("address", branch.address);
    setNotFound(false);
  }

  function handleBranchCodeChange(e: React.ChangeEvent<HTMLInputElement>) {
    const value = e.target.value;
    onChange("bic", value);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      fetchBranchByCode(value.trim().toUpperCase());
    }, 500);
  }

  return (
    <FormSection title="Branch details">
      <div className="flex flex-col gap-4">
        {/* Branch code + name */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field id="survey-bic" label="Branch code">
            <div className="relative">
              <Input
                id="survey-bic"
                placeholder="e.g. A0001"
                autoComplete="off"
                value={values.bic ?? ""}
                onChange={handleBranchCodeChange}
                aria-invalid={notFound || undefined}
                className="pr-10 font-mono uppercase placeholder:normal-case"
              />
              {loading && (
                <Loader2
                  aria-label="Looking up branch"
                  className="absolute top-1/2 right-3 size-4 -translate-y-1/2 animate-spin text-muted-foreground"
                />
              )}
            </div>
            {notFound && (
              <p className="flex items-center gap-2 text-sm text-destructive">
                <CircleAlert className="size-4 shrink-0" strokeWidth={1.5} />
                Branch code not found in the branch master
              </p>
            )}
            {branch && (
              <p role="status" className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                <Badge>{REPORT_TYPE_LABELS[branch.report_type]}</Badge>
                {branch.report_type === "installation" && (
                  <>
                    <span className="whitespace-nowrap">PO no: {branch.po_no || "—"}</span>
                    <span className="whitespace-nowrap">PO date: {formatDate(branch.po_date)}</span>
                  </>
                )}
              </p>
            )}
            {existingSurveys.length > 0 && (
              <div className="flex flex-col gap-1 rounded-md border border-warning/25 bg-warning-surface px-3 py-2.5 text-sm text-warning">
                <p className="flex items-center gap-2 font-medium">
                  <TriangleAlert className="size-4 shrink-0" strokeWidth={1.5} />
                  A report for this branch already exists
                </p>
                {existingSurveys.map((s) => (
                  <p key={s.id} className="pl-6 font-mono text-xs tabular-nums">
                    Visit date {s.visit_date || "not recorded"}
                  </p>
                ))}
              </div>
            )}
          </Field>
          <LockedInput
            id="survey-branch-name"
            label="Branch name"
            placeholder="Filled from branch code"
            value={values.branch_name}
            onChange={(v) => onChange("branch_name", v)}
          />
        </div>

        {/* State / district / zone */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <LockedInput id="survey-state" label="State" placeholder="Filled from branch code" value={values.state} onChange={(v) => onChange("state", v)} />
          <LockedInput id="survey-district" label="District" placeholder="Filled from branch code" value={values.district} onChange={(v) => onChange("district", v)} />
          <LockedInput id="survey-zone" label="Zone" placeholder="Filled from branch code" value={values.zone} onChange={(v) => onChange("zone", v)} />
        </div>

        <LockedInput id="survey-address" label="Address" placeholder="Filled from branch code" value={values.address} onChange={(v) => onChange("address", v)} />

        <Separator />

        {/* Branch manager + phone */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field id="survey-manager" label="Branch manager">
            <Input
              id="survey-manager"
              placeholder="e.g. Suresh Nair"
              autoComplete="off"
              value={values.manager_name ?? ""}
              onChange={(e) => onChange("manager_name", e.target.value)}
            />
          </Field>

          <Field id="survey-phone" label="Phone number">
            <Input
              id="survey-phone"
              type="tel"
              inputMode="tel"
              placeholder="10 or 11 digits"
              maxLength={11}
              value={values.phone_no ?? ""}
              onChange={(e) => onChange("phone_no", e.target.value)}
              className="font-mono tabular-nums placeholder:font-sans"
            />
            {showSecondPhone && (
              <Input
                id="survey-phone-alt"
                type="tel"
                inputMode="tel"
                aria-label="Alternate phone number"
                placeholder="Alternate number"
                maxLength={11}
                value={values.phone_no_alt ?? ""}
                onChange={(e) => onChange("phone_no_alt", e.target.value)}
                className="font-mono tabular-nums placeholder:font-sans"
              />
            )}
            <Button
              type="button"
              variant="link"
              onClick={() => {
                if (showSecondPhone) onChange("phone_no_alt", "");
                setShowSecondPhone(!showSecondPhone);
              }}
              className="h-auto w-fit gap-2 px-0 py-1 text-sm"
            >
              {showSecondPhone ? <Minus className="size-4" strokeWidth={1.5} /> : <Plus className="size-4" strokeWidth={1.5} />}
              {showSecondPhone ? "Remove alternate number" : "Add alternate number"}
            </Button>
          </Field>
        </div>

        {/* Date of visit + survey type */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field id="survey-visit-date" label="Date of visit">
            <Input
              id="survey-visit-date"
              type="text"
              inputMode="numeric"
              placeholder="DD-MM-YYYY"
              value={values.visit_date ?? ""}
              onChange={(e) => onChange("visit_date", formatVisitDateInput(e.target.value, values.visit_date ?? ""))}
              maxLength={10}
              aria-describedby="survey-visit-date-hint"
              className="font-mono tabular-nums"
            />
            <p id="survey-visit-date-hint" className="text-xs text-muted-foreground">
              If left blank, the upload date is used
            </p>
          </Field>
          <Field id="survey-type" label="Survey type">
            <Select
              items={SURVEY_TYPES}
              value={values.survey_type ?? ""}
              onValueChange={(v) => onChange("survey_type", (v as string | null) ?? "")}
            >
              <SelectTrigger id="survey-type" className="w-full">
                <SelectValue placeholder="Select type" />
              </SelectTrigger>
              <SelectContent>
                {Object.entries(SURVEY_TYPES).map(([value, label]) => (
                  <SelectItem key={value} value={value}>
                    {label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
        </div>
      </div>
    </FormSection>
  );
})
