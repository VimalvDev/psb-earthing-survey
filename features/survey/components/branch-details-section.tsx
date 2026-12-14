"use client";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useState, useRef } from "react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { FiPlus, FiLoader } from "react-icons/fi";
import { LockedInput } from "@/components/ui/locked-input";
import { SectionHeading } from "@/components/ui/section-heading";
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
    <section className="bg-white border border-gray-200 rounded-xl p-4 md:p-5">
      <SectionHeading>Branch Details</SectionHeading>

      <div className="flex flex-col gap-2">
        {/* Branch Code + Name */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="flex flex-col gap-1.5">
          <Label className="text-[13px] font-semibold text-gray-700">Branch Code</Label>
          <div className="relative">
            <Input
              placeholder="e.g. A0001"
              value={values.bic ?? ""}
              onChange={handleBranchCodeChange}
              className={`h-9 text-sm ${notFound ? "border-[#E41E23] focus-visible:ring-[#E41E23]" : ""}`}
            />
            {loading && (
              <FiLoader
                size={14}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 animate-spin"
              />
            )}
          </div>
          {notFound && (
            <span className="text-[10px] text-[#E41E23]">Branch code not found in records</span>
          )}
          {existingSurveys.length > 0 && (
            <div className="text-[10px] text-amber-600 mt-0.5 space-y-0.5">
              <p>A report with this branch code already exists:</p>
              {existingSurveys.map(s => (
                <p key={s.id} className="font-semibold">• Date: {s.visit_date || 'N/A'}</p>
              ))}
            </div>
          )}
        </div>
        <LockedInput
          label="Branch Name"
          placeholder="Auto-filled from Branch Code"
          value={values.branch_name}
          onChange={(v) => onChange("branch_name", v)}
        />
      </div>

      {/* Report Category — read-only, derived from branch master */}
      {branchCategory && (
        <div className="flex flex-col gap-1">
          <Label className="text-[13px] font-semibold text-gray-700">Report Category</Label>
          <div className="h-9 flex items-center px-3 text-sm bg-gray-50 border border-gray-200 rounded-md text-gray-900">
            {CATEGORY_LABELS[branchCategory]}
          </div>
        </div>
      )}

      {/* State / District / Zone */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <LockedInput label="State" placeholder="Auto-filled" value={values.state} onChange={(v) => onChange("state", v)} />
        <LockedInput label="District" placeholder="Auto-filled" value={values.district} onChange={(v) => onChange("district", v)} />
        <LockedInput label="Zone" placeholder="Auto-filled" value={values.zone} onChange={(v) => onChange("zone", v)} />
      </div>

      {/* Address */}
      <div className="w-full">
        <LockedInput label="Address" placeholder="Auto-filled" value={values.address} onChange={(v) => onChange("address", v)} />
      </div>

      {/* Branch Manager + Phone */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="flex flex-col gap-1.5">
          <Label className="text-[13px] font-semibold text-gray-700">Branch Manager Name</Label>
          <Input
            placeholder="e.g. Suresh Nair"
            value={values.manager_name ?? ""}
            onChange={(e) => onChange("manager_name", e.target.value)}
            className="h-9 text-sm"
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <Label className="text-[13px] font-semibold text-gray-700">Phone No.</Label>
          <Input
            placeholder="e.g. 10 or 11 digits"
            maxLength={11}
            value={values.phone_no ?? ""}
            onChange={(e) => onChange("phone_no", e.target.value)}
            className="h-9 text-sm"
          />
          {showSecondPhone && (
            <Input
              placeholder="Alternate number"
              maxLength={11}
              value={values.phone_no_alt ?? ""}
              onChange={(e) => onChange("phone_no_alt", e.target.value)}
              className="h-9 text-sm mt-1"
            />
          )}
          <button
            type="button"
            onClick={() => setShowSecondPhone((v) => !v)}
            className="text-[11px] text-[#027D3F] hover:text-[#02612f] cursor-pointer text-left w-fit flex items-center gap-1.5 transition-colors duration-150 font-medium mt-1"
          >
            <FiPlus size={12} />
            {showSecondPhone ? "Remove Alternate" : "Add Alternate Number"}
          </button>
        </div>
      </div>

      {/* Date of Visit + Survey Type */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="flex flex-col gap-1.5">
          <Label className="text-[13px] font-semibold text-gray-700">Date of Visit</Label>
          <Input
            type="text"
            placeholder="DD-MM-YYYY"
            value={values.visit_date ?? ""}
            onChange={(e) => onChange("visit_date", e.target.value)}
            className="h-9 text-sm font-mono"
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label className="text-[13px] font-semibold text-gray-700">Survey Type</Label>
          <Select
            value={values.survey_type ?? ""}
            onValueChange={(v) => onChange("survey_type", v ?? "")}
          >
            <SelectTrigger className="h-9 text-sm">
              <SelectValue placeholder="Select type" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="routine" className="text-sm">Routine Inspection</SelectItem>
              <SelectItem value="post-rectification" className="text-sm">Post-Rectification</SelectItem>
              <SelectItem value="complaint" className="text-sm">Complaint Based</SelectItem>
              <SelectItem value="annual-audit" className="text-sm">Annual Audit</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>
      </div>
    </section>
  );
}