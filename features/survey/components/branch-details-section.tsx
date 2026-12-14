"use client";

import { Input } from "@/components/ui/input";
import { useState, useRef } from "react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { CircleAlert, Loader2, Minus, Plus, TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { LockedInput } from "@/components/ui/locked-input";
import { FormSection, Field, CodeTag } from "@/features/survey/components/form-section";
import { createClient } from "@/lib/supabase/client";

type BranchCategory = "existing_amc" | "new_installation";

interface BranchData {
  bic: string;
  branch_name: string;
  zone: string;
  district: string;
  state: string;
  address: string;
  manager_name: string;
  phone_no: string;
  branch_category: BranchCategory | null;
}

// Same four options and values as before; labels shown in the trigger via `items`
const SURVEY_TYPES: Record<string, string> = {
  routine: "Routine inspection",
  "post-rectification": "Post-rectification",
  complaint: "Complaint based",
  "annual-audit": "Annual audit",
};

const CATEGORY_LABELS: Record<BranchCategory, string> = {
  existing_amc: "Existing / AMC",
  new_installation: "New Data",
};

interface BranchDetailsSectionProps {
  onChange: (field: string, value: string) => void;
  values: Record<string, string>;
}

export function BranchDetailsSection({ onChange, values }: BranchDetailsSectionProps) {
  const [existingSurveys, setExistingSurveys] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [notFound, setNotFound] = useState(false);
  const [showSecondPhone, setShowSecondPhone] = useState(false);
  const [branchCategory, setBranchCategory] = useState<BranchCategory | null>(null);
  const debounceRef = useRef<NodeJS.Timeout | null>(null);
  const latestLookupRef = useRef(0);

  const supabase = createClient();

  async function fetchBranchByCode(code: string) {
    if (!code || code.length < 3) {
      latestLookupRef.current++; // cancel any in-flight lookup for a longer code
      setLoading(false);
      setExistingSurveys([]);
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
      .select("bic, branch_name, zone, district, state, address, manager_name, phone_no, branch_category")
      .ilike("bic", pattern)
      .single();

    // Check for existing surveys
    const { data: surveysData } = await supabase
      .from("surveys")
      .select("id, visit_date")
      .ilike("bic", pattern)
      .order("created_at", { ascending: false });

    if (lookupId !== latestLookupRef.current) return;

    if (surveysData && surveysData.length > 0) {
      setExistingSurveys(surveysData);
    } else {
      setExistingSurveys([]);
    }

    setLoading(false);

    if (error || !data) {
      setNotFound(true);
      setBranchCategory(null);
      ["branch_name", "zone", "district", "state", "address", "manager_name", "phone_no"].forEach(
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
    onChange("manager_name", branch.manager_name);
    onChange("phone_no", branch.phone_no);
    setBranchCategory(branch.branch_category ?? null);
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

        {/* Report category — read-only, derived from branch master */}
        {branchCategory && (
          <Field id="survey-category" label="Report category" aside={<CodeTag>From branch master</CodeTag>}>
            <div
              id="survey-category"
              className="flex h-11 items-center rounded-md border border-border bg-muted px-3 text-base text-foreground md:h-10 md:text-sm"
            >
              {CATEGORY_LABELS[branchCategory]}
            </div>
          </Field>
        )}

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
              onClick={() => setShowSecondPhone((v) => !v)}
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
              onChange={(e) => onChange("visit_date", e.target.value)}
              className="font-mono tabular-nums"
            />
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
}
