"use client";

import { memo, useCallback, useDeferredValue, useMemo, useState, useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { FiX, FiSave, FiLoader, FiSearch, FiTrash2, FiUploadCloud, FiCamera } from "react-icons/fi";
import * as XLSX from "xlsx";
import { createClient } from "@/lib/supabase/client";
import { readAll } from "@/features/dashboard/stats";
import { invalidateReportData } from "@/features/records/queries";
import { EMPTY_BRANCHES } from "@/features/summary/empty-branches";

interface EditScheduleModalProps {
  year: string;
  onClose: () => void;
}

/** The saved schedule sheet, by branch code (empty when there is none yet). */
async function loadScheduleFile() {
  const fallbackDatesMap = new Map<string, any>();
  try {
    const scheduleUrl = `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/schedules/schedule.xlsx?t=${Date.now()}`;
    const res = await fetch(scheduleUrl);
    if (res.ok) {
      const arrayBuffer = await res.arrayBuffer();
      const workbook = XLSX.read(arrayBuffer, { type: "array" });
      const worksheet = workbook.Sheets[workbook.SheetNames[0]];
      const json = XLSX.utils.sheet_to_json(worksheet, { raw: false }) as any[];
      for (const row of json) {
        const bic = row["Branch Code"];
        if (bic) fallbackDatesMap.set(String(bic).trim().toUpperCase(), row);
      }
    } else {
      console.warn("Schedule fallback returned non-OK status:", res.status);
    }
  } catch (err) {
    console.warn("No existing schedule found or failed to parse.", err);
  }
  return fallbackDatesMap;
}

/** AMC branches, engineers, the year's AMC surveys and the saved schedule, read in parallel and merged into the sheet's rows. */
async function loadSchedule(year: string) {
  const supabase = createClient();
  const [branchesData, engRes, surveysData, fallbackDatesMap] = await Promise.all([
    readAll<any>((head) =>
      supabase.from("branches").select("id, bic, address, state, district, zone, branch_name", { count: "exact", head }).eq("report_type", "amc").order("bic", { ascending: true })
    ).catch((error) => {
      console.error("Failed to fetch branches:", error);
      throw new Error("Failed to load branches from database.");
    }),
    // Optional: without engineers the sheet still opens
    supabase.from("engineers").select("name, emp_id, email, mobile_number, designation").order("name"),
    readAll<any>((head) =>
      supabase
        .from("surveys")
        .select("bic, visit_date, surveyor_emp_id, surveyor_name, site_photo", { count: "exact", head })
        .eq("financial_year", year)
        .eq("report_type", "amc")
        .order("id", { ascending: true })
    ).catch((error) => {
      console.error("Failed to fetch surveys:", error);
      throw new Error("Failed to load surveys from database.");
    }),
    loadScheduleFile(),
  ]);
  if (engRes.error) console.warn("Failed to load engineers:", engRes.error);

  const completedSurveysByBic = new Map<string, any>();
  for (const s of surveysData) {
    if (!s.bic) continue;
    const nbic = String(s.bic).trim().toUpperCase();
    if (!completedSurveysByBic.has(nbic) || new Date(s.visit_date) > new Date(completedSurveysByBic.get(nbic).visit_date)) {
      completedSurveysByBic.set(nbic, s);
    }
  }

  // 4. Merge
  const merged = branchesData.map(b => {
    const bic = String(b.bic || "").trim().toUpperCase();
    const existing = fallbackDatesMap.get(bic) || {};
    const survey = completedSurveysByBic.get(bic);
    
    const isEmpty = EMPTY_BRANCHES.has(bic);
    const date = survey ? survey.visit_date : isEmpty ? "" : (existing["Date"] || "");
    const spd = survey ? "yes" : isEmpty ? "" : (existing["Spd"] || "yes");
    const earthing = survey ? "yes" : isEmpty ? "" : (existing["Earthing"] || "yes");

    return {
      id: b.id,
      bic: b.bic,
      branch_name: b.branch_name,
      address: b.address,
      state: b.state,
      district: b.district,
      zone: b.zone,
      date,
      spd,
      earthing,
      surveyor_emp_id: survey ? survey.surveyor_emp_id : (existing["surveyor_emp_id"] || ""),
      original_surveyor_emp_id: survey ? survey.surveyor_emp_id : (existing["surveyor_emp_id"] || ""),
      surveyor_name: survey ? survey.surveyor_name : "",
      hasSurvey: !!survey,
      isModified: false
    };
  });

  return { rows: merged as SheetRow[], engineers: (engRes.data ?? []) as Engineer[] };
}

type Engineer = { name: string; emp_id: string; email: string; mobile_number: string | null; designation: string | null };
// Rows come from loosely typed reads; pendingFile is a photo picked here, sent on save
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- the sheet's row fields were untyped before this change
type SheetRow = Record<string, any>;
// One empty list for every render, so memoized rows and lists keep their inputs
const NO_ROWS: SheetRow[] = [];
const NO_ENGINEERS: Engineer[] = [];

export function EditScheduleModal({ year, onClose }: EditScheduleModalProps) {
  const queryClient = useQueryClient();
  // Cached: reopening shows the last copy at once and refreshes it behind; edits live in `edited`
  const { data: loaded, isPending: isLoading, error: loadError } = useQuery({
    queryKey: ["edit-schedule", year],
    queryFn: () => loadSchedule(year),
  });
  const [edited, setData] = useState<SheetRow[] | null>(null);
  const data = edited ?? loaded?.rows ?? NO_ROWS;
  const engineers = loaded?.engineers ?? NO_ENGINEERS;
  const [isSaving, setIsSaving] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedState, setSelectedState] = useState("");
  const [selectedDistrict, setSelectedDistrict] = useState("");
  const [deletedBics, setDeletedBics] = useState<string[]>([]);
  const [uploadingRow, setUploadingRow] = useState<number | null>(null);
  const [draggedRow, setDraggedRow] = useState<number | null>(null);
  const supabase = createClient();

  useEffect(() => {
    if (!loadError) return;
    console.error("Root cause for edit failure:", loadError);
    alert("Unable to load branch records. Please try again.");
  }, [loadError]);

  // The box updates at once; the 1,800-row filter follows when the device has time
  const deferredSearch = useDeferredValue(searchQuery);
  const stateOptions = useMemo(
    () => Array.from(new Set(data.map(d => d.state).filter(Boolean))).sort() as string[],
    [data]
  );
  const districtOptions = useMemo(
    () => Array.from(new Set(data.filter(d => !selectedState || d.state === selectedState).map(d => d.district).filter(Boolean))).sort() as string[],
    [data, selectedState]
  );

  // Stable handlers (they change only when fresh rows load), so unchanged rows skip re-rendering
  const loadedRows = loaded?.rows;
  const updateRows = useCallback(
    (fn: (rows: SheetRow[]) => SheetRow[]) => setData((prev) => fn(prev ?? loadedRows ?? NO_ROWS)),
    [loadedRows]
  );

  const handleChange = useCallback((index: number, field: string, value: string) => {
    updateRows((rows) => {
      const next = [...rows];
      next[index] = { ...next[index], [field]: value, isModified: true };
      return next;
    });
  }, [updateRows]);

  // file null removes the pending photo
  const handleImageUpload = useCallback((index: number, row: SheetRow, file: File | null) => {
    if (file && (!row.bic || !row.surveyor_emp_id)) {
      alert("Please ensure Branch Code and Surveyor are selected before uploading.");
      return;
    }
    updateRows((rows) => {
      const next = [...rows];
      next[index] = { ...next[index], pendingFile: file };
      return next;
    });
  }, [updateRows]);

  const handleDeleteBranch = useCallback((index: number, row: SheetRow) => {
    if (row.bic) {
      setDeletedBics(prev => [...prev, String(row.bic).trim().toUpperCase()]);
    }
    updateRows((rows) => rows.filter((_, i) => i !== index));
  }, [updateRows]);

  const handleSave = async () => {
    setIsSaving(true);
    try {
      // 0. Process pending survey uploads
      const pendingRows = data.filter(r => r.pendingFile && !r.hasSurvey && r.surveyor_emp_id);
      
      if (pendingRows.length > 0) {
        const results = await Promise.allSettled(pendingRows.map(async (row) => {
          const surveyor = engineers.find(e => String(e.emp_id) === String(row.surveyor_emp_id));
          const surveyId = `PSB-${new Date().getFullYear()}-${Math.random().toString(36).toUpperCase().slice(2, 7)}`;
          const fileName = `${surveyId}/form-${Date.now()}.jpg`;
          const { error: uploadError } = await supabase.storage
            .from('survey-photos')
            .upload(fileName, row.pendingFile, { contentType: row.pendingFile.type, upsert: true });

          if (uploadError) throw uploadError;

          const { data: { publicUrl } } = supabase.storage.from('survey-photos').getPublicUrl(fileName);

          let formattedDate = row.date || new Date().toISOString().split('T')[0];
          if (formattedDate.includes('/')) {
            const parts = formattedDate.split('/');
            if (parts.length === 3 && parts[2].length === 4) {
              formattedDate = `${parts[2]}-${parts[1].padStart(2, '0')}-${parts[0].padStart(2, '0')}`;
            }
          } else if (formattedDate.includes('-')) {
            const parts = formattedDate.split('-');
            if (parts.length === 3 && parts[2].length === 4) {
              formattedDate = `${parts[2]}-${parts[1].padStart(2, '0')}-${parts[0].padStart(2, '0')}`;
            }
          }

          const payload = {
            survey_id: surveyId,
            bic: row.bic,
            branch_name: row.branch_name,
            address: row.address,
            state: row.state,
            district: row.district,
            zone: row.zone,
            surveyor_name: surveyor?.name || "",
            surveyor_emp_id: surveyor?.emp_id || "",
            surveyor_email: surveyor?.email || "",
            surveyor_mobile: surveyor?.mobile_number || "",
            surveyor_designation: surveyor?.designation || "",
            survey_type: "annual-audit",
            visit_date: formattedDate,
            readings: {
              "EP-1": "229",
              "EP-2": "229",
              "EP-3": "1",
            },
            equipment: [{ make: "WACO", model: "KEW 4105A" }],
            checklist: {},
            overall_status: "Pass",
            site_photo: { form: publicUrl }
          };

          const res = await fetch("/api/surveys", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
          });

          if (!res.ok) {
            const err = await res.json();
            throw new Error(`Branch ${row.bic}: ` + (err.error || "Failed to submit survey"));
          }
          
          return row.bic;
        }));

        const successfulBics = new Set(
          results.filter(r => r.status === 'fulfilled').map(r => (r as PromiseFulfilledResult<string>).value)
        );

        if (successfulBics.size > 0) {
          setData(prev => (prev ?? data).map(r => 
            successfulBics.has(r.bic) ? { ...r, hasSurvey: true, pendingFile: null as any } : r
          ));
        }

        const failures = results.filter(r => r.status === 'rejected');
        if (failures.length > 0) {
          const errorMsg = failures.map(f => (f as PromiseRejectedResult).reason.message).join("\n");
          throw new Error("Some surveys failed to submit:\n" + errorMsg);
        }
      }

      const branchesToUpsert: any[] = [];
      const surveyUpdates: any[] = [];

      let validationError = null;

      data.forEach(r => {
        if (!r.bic) return; // Skip empty branch codes

        if (r.isModified) {
          branchesToUpsert.push({
            bic: r.bic.trim().toUpperCase(),
            address: r.address || "",
            state: r.state || "",
            district: r.district || "",
            zone: r.zone || "",
            branch_name: r.branch_name || ""
          });
        }

        // Track surveyor changes for completed surveys
        if (r.hasSurvey && r.surveyor_emp_id && r.surveyor_emp_id !== r.original_surveyor_emp_id) {
          const surveyor = engineers.find(e => String(e.emp_id) === String(r.surveyor_emp_id));
          if (surveyor) {
            surveyUpdates.push({
              bic: r.bic.trim().toUpperCase(),
              surveyor_emp_id: surveyor.emp_id,
              surveyor_name: surveyor.name,
              surveyor_email: surveyor.email
            });
          }
        }
      });

      if (validationError) {
        throw new Error(validationError);
      }

      // Build the schedule rows for server-side Excel generation
      const scheduleRows = data.filter(r => r.bic).map(r => ({
        bic: r.bic ?? "",
        address: r.address ?? "",
        state: r.state ?? "",
        district: r.district ?? "",
        zone: r.zone ?? "",
        date: r.date ?? "",
        spd: r.spd ?? "",
        earthing: r.earthing ?? ""
      }));

      // 2. Save Branches to DB + generate Excel server-side
      const res = await fetch("/api/admin/save-branches", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ branches: branchesToUpsert, deletedBics, surveyUpdates, scheduleRows, financialYear: year })
      });
      if (!res.ok) {
        const errBody = await res.json().catch(() => ({}));
        throw new Error(errBody.error || "Failed to save branch details to database.");
      }

      alert("Schedule saved successfully!");
      onClose();
    } catch (err: any) {
      console.error(err);
      alert("Failed to save schedule: " + err.message);
    } finally {
      // Even a failed save may have created reports: reload this sheet and every report list
      invalidateReportData(queryClient);
      setIsSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-2 sm:p-4">
      <div className="bg-white rounded-2xl sm:rounded-3xl w-full max-w-[95vw] lg:max-w-[1400px] h-[96dvh] sm:h-[90vh] flex flex-col overflow-hidden border border-gray-100 motion-lift">
        
        {/* Header */}
        <div className="relative flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between px-4 sm:px-6 py-4 border-b border-gray-100 bg-gray-50/50">
          <div className="pr-10 lg:pr-0">
            <h2 className="text-lg sm:text-xl font-bold text-gray-900">
              Edit Excel Sheet (FY {year}) <span className="text-sm font-medium text-gray-500 ml-2">(Total: {data.length})</span>
            </h2>
            <p className="text-sm text-gray-500 mt-0.5">Edit visit dates, SPD, and Earthing status directly.</p>
          </div>
          <div className="flex flex-wrap items-center gap-2 lg:gap-3">
            <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
              <div className="relative w-full sm:w-auto">
                <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                <input
                  type="text"
                  placeholder="Search branches..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-9 pr-4 py-2 w-full sm:w-48 rounded-xl border border-gray-200 text-sm focus:border-[#027D3F] focus:ring-1 focus:ring-[#027D3F] outline-none"
                />
              </div>
              <select
                value={selectedState}
                onChange={(e) => {
                  setSelectedState(e.target.value);
                  setSelectedDistrict(""); // Reset district when state changes
                }}
                className="px-3 py-2 rounded-xl border border-gray-200 text-sm focus:border-[#027D3F] focus:ring-1 focus:ring-[#027D3F] outline-none bg-white text-gray-700 max-w-[150px]"
              >
                <option value="">All States</option>
                {stateOptions.map(s => (
                  <option key={s as string} value={s as string}>{s as string}</option>
                ))}
              </select>
              <select
                value={selectedDistrict}
                onChange={(e) => setSelectedDistrict(e.target.value)}
                className="px-3 py-2 rounded-xl border border-gray-200 text-sm focus:border-[#027D3F] focus:ring-1 focus:ring-[#027D3F] outline-none bg-white text-gray-700 max-w-[150px]"
              >
                <option value="">All Districts</option>
                {districtOptions.map(d => (
                  <option key={d as string} value={d as string}>{d as string}</option>
                ))}
              </select>
            </div>
            <button
              onClick={handleSave}
              disabled={isSaving || isLoading}
              className="px-5 py-2.5 rounded-xl bg-[#027D3F] hover:bg-[#02612f] text-white font-semibold text-sm flex items-center gap-2 transition-colors disabled:opacity-50"
            >
              {isSaving ? <FiLoader className="animate-spin" /> : <FiSave />}
              Save Changes
            </button>
            <button
              onClick={onClose}
              aria-label="Close"
              className="absolute right-3 top-3 lg:static p-2 rounded-xl text-gray-400 hover:text-gray-600 hover:bg-gray-100 transition-colors"
            >
              <FiX size={20} />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 min-h-0 flex flex-col bg-gray-50 p-3 sm:p-6">
          {isLoading ? (
            <div aria-busy="true" aria-label="Loading branches" className="flex-1 min-h-0 flex flex-col gap-2 overflow-hidden rounded-xl border border-gray-200 bg-white p-3">
              <div className="h-9 rounded-md bg-gray-100" />
              {Array.from({ length: 12 }, (_, i) => (
                <div key={i} className="h-10 shrink-0 animate-pulse rounded-md bg-gray-50" />
              ))}
            </div>
          ) : (
            <div className="flex-1 min-h-0 flex flex-col bg-white border border-gray-200 rounded-xl overflow-hidden">
              <div className="flex-1 min-h-0 overflow-auto">
                {/* A minimum width so narrow screens scroll sideways instead of squashing every column */}
                <table className="w-full min-w-[1300px] text-sm text-left">
                  <thead className="sticky top-0 bg-gray-100 z-10 text-xs uppercase text-gray-600 font-bold border-b border-gray-200">
                    <tr>
                      <th className="px-4 py-3 whitespace-nowrap">Branch Code</th>
                      <th className="px-4 py-3 whitespace-nowrap min-w-[11rem]">State</th>
                      <th className="px-4 py-3 whitespace-nowrap">District</th>
                      <th className="px-4 py-3 whitespace-nowrap min-w-[200px]">Surveyor Name</th>
                      <th className="px-4 py-3 whitespace-nowrap">Visit Date</th>
                      <th className="px-4 py-3 whitespace-nowrap">SPD Status</th>
                      <th className="px-4 py-3 whitespace-nowrap">Earthing Status</th>
                      <th className="px-4 py-3 whitespace-nowrap">Image Upload</th>
                      <th className="px-4 py-3 whitespace-nowrap w-10"></th>
                    </tr>
                  </thead>
                  <SheetBody
                    rows={data}
                    state={selectedState}
                    district={selectedDistrict}
                    search={deferredSearch}
                    engineers={engineers}
                    draggedRow={draggedRow}
                    onChange={handleChange}
                    onImage={handleImageUpload}
                    onDelete={handleDeleteBranch}
                    onDrag={setDraggedRow}
                  />
                </table>
              </div>
            </div>
          )}
        </div>
      </div>

    </div>
  );
}

type RowProps = {
  row: SheetRow;
  i: number;
  engineers: Engineer[];
  isDragged: boolean;
  onChange: (index: number, field: string, value: string) => void;
  onImage: (index: number, row: SheetRow, file: File | null) => void;
  onDelete: (index: number, row: SheetRow) => void;
  onDrag: (index: number | null) => void;
};

const FIRST_ROWS = 60;

/**
 * The sheet's rows. Mounted once the data is there: the first 60 show at once and the rest
 * follow in a background render the browser can interrupt, so opening ~1,800 rows does not
 * freeze slow phones. Only the count is deferred; rows stay live, so typing is never delayed.
 */
function SheetBody({ rows, state, district, search, draggedRow, ...rowProps }: Omit<RowProps, "row" | "i" | "isDragged"> & {
  rows: SheetRow[];
  state: string;
  district: string;
  search: string;
  draggedRow: number | null;
}) {
  const shown = useDeferredValue(rows.length, Math.min(rows.length, FIRST_ROWS));
  const searchLower = search.toLowerCase();
  return (
    <tbody className="divide-y divide-gray-100">
      {rows.map((row, i) => {
        if (i >= shown) return null;
        if (state && row.state !== state) return null;
        if (district && row.district !== district) return null;
        if (searchLower && !row.bic?.toLowerCase().includes(searchLower) && !row.address?.toLowerCase().includes(searchLower)) return null;
        return <ScheduleRow key={i} row={row} i={i} isDragged={draggedRow === i} {...rowProps} />;
      })}
    </tbody>
  );
}

/** One sheet row. Memoized: typing in one row re-renders that row, not all ~1,800. */
const ScheduleRow = memo(function ScheduleRow({ row, i, engineers, isDragged, onChange, onImage, onDelete, onDrag }: RowProps) {
  return (
      <tr className={`transition-colors ${row.hasSurvey ? 'bg-green-50/50 hover:bg-green-50' : 'hover:bg-gray-50'}`}>
        <td className="px-4 py-2 font-medium text-gray-900 whitespace-nowrap w-32">
          <input
            type="text"
            placeholder="A0000"
            value={row.bic}
            onChange={(e) => onChange(i, "bic", e.target.value)}
            disabled={row.hasSurvey}
            className={`w-full px-2 py-1.5 border border-transparent rounded-lg outline-none focus:border-[#027D3F] focus:ring-1 focus:ring-[#027D3F] transition-all bg-transparent text-gray-800 ${row.hasSurvey ? 'opacity-70 cursor-not-allowed' : ''}`}
          />
        </td>
        <td className="px-4 py-2 text-gray-500">
           <input
            type="text"
            placeholder="State"
            value={row.state || ""}
            onChange={(e) => onChange(i, "state", e.target.value)}
            className="w-full px-2 py-1.5 border border-transparent rounded-lg outline-none focus:border-[#027D3F] focus:ring-1 focus:ring-[#027D3F] transition-all bg-transparent text-gray-800"
          />
        </td>
        <td className="px-4 py-2 text-gray-500">
           <input
            type="text"
            placeholder="District"
            value={row.district || ""}
            onChange={(e) => onChange(i, "district", e.target.value)}
            className="w-full px-2 py-1.5 border border-transparent rounded-lg outline-none focus:border-[#027D3F] focus:ring-1 focus:ring-[#027D3F] transition-all bg-transparent text-gray-800"
          />
        </td>
        <td className="px-4 py-2">
          <select
            value={row.surveyor_emp_id || ""}
            onChange={(e) => onChange(i, "surveyor_emp_id", e.target.value)}
            className={`w-full px-3 py-1.5 border border-gray-200 rounded-lg outline-none focus:border-[#027D3F] focus:ring-1 focus:ring-[#027D3F] transition-all bg-white text-gray-800 ${row.hasSurvey ? 'opacity-90 bg-green-50/50' : ''}`}
          >
            <option value="">Select Surveyor</option>
            {engineers.map(e => (
              <option key={e.emp_id} value={e.emp_id}>{e.name} ({e.emp_id})</option>
            ))}
            {row.hasSurvey && row.surveyor_emp_id && !engineers.find(e => String(e.emp_id) === String(row.surveyor_emp_id)) && (
              <option value={row.surveyor_emp_id}>{row.surveyor_name || row.surveyor_emp_id}</option>
            )}
          </select>
        </td>
        <td className="px-4 py-2">
          <input
            type="text"
            placeholder="DD/MM/YYYY"
            value={row.date}
            onChange={(e) => onChange(i, "date", e.target.value)}
            disabled={row.hasSurvey}
            className={`w-full px-3 py-1.5 border border-gray-200 rounded-lg outline-none focus:border-[#027D3F] focus:ring-1 focus:ring-[#027D3F] transition-all bg-white text-gray-800 ${row.hasSurvey ? 'opacity-70 cursor-not-allowed bg-gray-50' : ''}`}
          />
        </td>
        <td className="px-4 py-2">
          <select
            value={row.spd}
            onChange={(e) => onChange(i, "spd", e.target.value)}
            className="w-full px-3 py-1.5 border border-gray-200 rounded-lg outline-none focus:border-[#027D3F] focus:ring-1 focus:ring-[#027D3F] transition-all bg-white text-gray-800"
          >
            <option value="yes">yes</option>
            <option value="no">no</option>
          </select>
        </td>
        <td className="px-4 py-2">
          <select
            value={row.earthing}
            onChange={(e) => onChange(i, "earthing", e.target.value)}
            className="w-full px-3 py-1.5 border border-gray-200 rounded-lg outline-none focus:border-[#027D3F] focus:ring-1 focus:ring-[#027D3F] transition-all bg-white text-gray-800"
          >
            <option value="yes">yes</option>
            <option value="no">no</option>
          </select>
        </td>
        <td className="px-4 py-2">
          {!row.hasSurvey && (
            <div className="relative">
              {row.pendingFile ? (
                <div className="text-[#027D3F] flex items-center justify-between gap-1.5 text-xs font-semibold px-2 py-1.5 bg-green-50 rounded-lg border border-green-200">
                  <span>Pending Save</span>
                  <button onClick={() => onImage(i, row, null)} className="text-red-500 hover:text-red-700 bg-red-50 rounded-full p-1" title="Remove photo">
                    <FiX size={12} />
                  </button>
                </div>
              ) : (
                <>
                  <label 
                    className={`flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg border ${isDragged ? 'border-[#027D3F] bg-green-50 text-[#027D3F] border-dashed border-2' : 'border-[#027D3F] text-[#027D3F] hover:bg-[#027D3F] hover:text-white'} cursor-pointer transition-colors text-xs font-semibold`}
                    onDragOver={(e) => { e.preventDefault(); onDrag(i); }}
                    onDragLeave={(e) => { e.preventDefault(); onDrag(null); }}
                    onDrop={(e) => {
                      e.preventDefault();
                      onDrag(null);
                      if (e.dataTransfer.files?.[0]) {
                        onImage(i, row, e.dataTransfer.files[0]);
                      }
                    }}
                  >
                    <FiCamera size={14} /> {isDragged ? 'Drop Photo!' : 'Photo'}
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => e.target.files?.[0] && onImage(i, row, e.target.files[0])}
                    />
                  </label>
                </>
              )}
            </div>
          )}
          {row.hasSurvey && (
            <span className="text-xs font-semibold text-green-700 bg-green-100 px-2 py-1 rounded-md block text-center">Uploaded</span>
          )}
        </td>
        <td className="px-4 py-2 text-right">
          {!row.hasSurvey && (
            <button
              onClick={() => onDelete(i, row)}
              className="p-1.5 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors"
              title="Delete branch"
            >
              <FiTrash2 size={16} />
            </button>
          )}
        </td>
      </tr>
  );
});
