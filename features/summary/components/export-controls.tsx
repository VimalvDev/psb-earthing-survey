"use client";

import { useState, useEffect } from "react";
import { FiDownload, FiEdit3, FiLoader } from "react-icons/fi";
import * as XLSX from "xlsx-js-style";

import { saveAs } from "file-saver";
import { downloadZip } from "client-zip";
import { createClient } from "@/lib/supabase/client";
import { EditScheduleModal } from "@/features/summary/components/edit-schedule-modal";
import { useCurrentUser } from "@/lib/hooks/use-current-user";
import { nextFinancialYear } from "@/lib/financial-year";

interface ExportControlsProps {
  year: string;
}

// ─── Module-level state: survives React unmount / SPA navigation ────
interface ZipExportState {
  phase: "idle" | "preparing" | "processing" | "finalizing" | "error";
  processed: number;
  total: number;
  error?: string;
  year?: string;
}

const ZIP_CONCURRENCY = 16;
let _globalState: ZipExportState = { phase: "idle", processed: 0, total: 0 };
const _subs = new Set<() => void>();

function _set(patch: Partial<ZipExportState>) {
  _globalState = { ..._globalState, ...patch };
  _subs.forEach(fn => fn());
}

// Retries network errors / 5xx / 429; returns null for broken URLs so they are skipped.
async function fetchPhoto(url: string): Promise<Blob | null> {
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const res = await fetch(url);
      if (res.ok) return await res.blob();
      if (res.status < 500 && res.status !== 429) return null;
    } catch {}
    await new Promise(r => setTimeout(r, 500 * 2 ** attempt));
  }
  return null;
}

// Fetches with bounded concurrency and yields files as they finish, so client-zip writes them while others download.
async function* fetchPhotos(files: { filename: string; url: string }[], folder: string, onDone: (ok: boolean) => void) {
  const ready: { name: string; input: Blob }[] = [];
  let wake: (() => void) | null = null;
  let next = 0;
  let finished = false;
  const worker = async () => {
    while (next < files.length) {
      const f = files[next++];
      const blob = await fetchPhoto(f.url);
      if (blob) ready.push({ name: `${folder}/${f.filename}`, input: blob });
      onDone(!!blob);
      wake?.();
    }
  };
  Promise.all(Array.from({ length: ZIP_CONCURRENCY }, worker)).then(() => { finished = true; wake?.(); });
  while (true) {
    if (ready.length) { yield ready.shift()!; continue; }
    if (finished) return;
    await new Promise<void>(r => { wake = r; });
    wake = null;
  }
}

async function _startExport(year: string) {
  // Already running?
  if (_globalState.phase === "preparing" || _globalState.phase === "processing" || _globalState.phase === "finalizing") return;
  _globalState = { phase: "preparing", processed: 0, total: 0, year };
  _set({});

  try {
    const res = await fetch(`/api/summary/export-zip?year=${encodeURIComponent(year)}`);
    if (!res.ok) throw new Error(await res.text() || "Failed to load report list");
    const { files } = (await res.json()) as { files: { filename: string; url: string }[] };
    if (files.length === 0) throw new Error("No report images found for this year");

    _set({ phase: "processing", total: files.length });
    let processed = 0;
    let saved = 0;
    const folder = `psb-report-${year}`;
    const zip = downloadZip(fetchPhotos(files, folder, ok => {
      processed++;
      if (ok) saved++;
      _set({ processed });
    }));
    const blob = await zip.blob();
    if (saved === 0) throw new Error("None of the report images could be downloaded");

    _set({ phase: "finalizing" });
    saveAs(blob, `${folder}.zip`);
    _set({ phase: "idle" });
    if (saved < files.length) alert(`${files.length - saved} of ${files.length} images could not be downloaded and were skipped.`);
  } catch (err: any) {
    console.error(err);
    _set({ phase: "error", error: err?.message || "Unknown error" });
  }
}
// ─── End module-level state ─────────────────────────────────────────

function formatDateSafely(val: any): string {
  if (!val) return "";
  if (typeof val === "string") {
    const parts = val.split(/[\/\-]/);
    if (parts.length === 3) {
      let d = parts[0], m = parts[1], y = parts[2];
      if (y.length === 2) y = "20" + y;
      if (parts[0].length === 4) {
        y = parts[0]; m = parts[1]; d = parts[2];
      }
      return `${d.padStart(2, "0")}/${m.padStart(2, "0")}/${y}`;
    }
    const d = new Date(val);
    if (!isNaN(d.getTime())) {
      return `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}/${d.getFullYear()}`;
    }
    return val;
  }
  if (val instanceof Date) {
    return `${String(val.getDate()).padStart(2, "0")}/${String(val.getMonth() + 1).padStart(2, "0")}/${val.getFullYear()}`;
  }
  return String(val);
}

function exportExcel(records: any[], yearString: string) {
  const headerText = `PSB REPORT FOR THE YEAR ${yearString}`
  const headers = ["Branch Code", "Branch Address", "State", "District", "Zone", "Visit Date", "Spd", "Earthing", "Status"]
  const aoa: any[][] = [[headerText], headers]
  
  records.forEach(r => {
    aoa.push([
      r.bic ?? "", r.address ?? "", r.state ?? "", r.district ?? "", r.zone ?? "",
      r._isSpecialNextYear ? r.visit_date : formatDateSafely(r.visit_date), r.spd ?? "", r.earthing ?? "", r.status ?? ""
    ])
  })
  
  const worksheet = XLSX.utils.aoa_to_sheet(aoa)
  worksheet["!merges"] = [{ s: { r: 0, c: 0 }, e: { r: 0, c: 8 } }]
  
  const cellA1 = worksheet[XLSX.utils.encode_cell({ r: 0, c: 0 })]
  if (cellA1) cellA1.s = { font: { bold: true, sz: 16 }, alignment: { horizontal: "center", vertical: "center" } }
  
  for (let C = 0; C < headers.length; ++C) {
    const address = XLSX.utils.encode_cell({ r: 1, c: C })
    if (worksheet[address]) {
      worksheet[address].s = {
        fill: { fgColor: { rgb: "9BBB59" } },
        font: { bold: true, color: { rgb: "000000" } },
        alignment: { horizontal: "center", vertical: "center" },
        border: { top: { style: "thin", color: { auto: 1 } }, bottom: { style: "thin", color: { auto: 1 } }, left: { style: "thin", color: { auto: 1 } }, right: { style: "thin", color: { auto: 1 } } }
      }
    }
  }

  // Apply row highlights for all new installation branches
  records.forEach((r, i) => {
    if (r._category === "new_installation") {
      const rowIndex = i + 2; // +2 because header is row 0 and 1
      for (let C = 0; C < headers.length; ++C) {
        const address = XLSX.utils.encode_cell({ r: rowIndex, c: C });
        if (!worksheet[address]) {
          worksheet[address] = { t: "s", v: "" };
        }
        worksheet[address].s = { fill: { fgColor: { rgb: "D9F99D" } } };
      }
    }
  });

  worksheet["!cols"] = [{ wch: 15 }, { wch: 60 }, { wch: 25 }, { wch: 25 }, { wch: 25 }, { wch: 30 }, { wch: 10 }, { wch: 10 }, { wch: 10 }]
  const workbook = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(workbook, worksheet, "Records")
  XLSX.writeFile(workbook, `psb-earthing-records-${yearString}.xlsx`)
}

export function ExportControls({ year }: ExportControlsProps) {
  const [isExporting, setIsExporting] = useState(false)
  const [isEditing, setIsEditing] = useState(false)
  const supabase = createClient()
  const { data: user } = useCurrentUser()

  // Subscribe to module-level export state
  const [zipState, setZipState] = useState<ZipExportState>(_globalState);

  useEffect(() => {
    // Sync immediately in case state changed while unmounted
    setZipState({ ..._globalState });
    const handler = () => setZipState({ ..._globalState });
    _subs.add(handler);
    return () => { _subs.delete(handler); };
  }, []);

  function handleExportImages() {
    if (!year) return alert("Please select a specific year to export.");
    _startExport(year);
  }

  const isActive = zipState.year === year && (zipState.phase === "preparing" || zipState.phase === "processing" || zipState.phase === "finalizing");
  const pct = zipState.total > 0 ? Math.round((zipState.processed / zipState.total) * 100) : 0;

  function renderButtonText() {
    if (zipState.year !== year) return "Download Reports";
    switch (zipState.phase) {
      case "preparing": return "Preparing...";
      case "processing": return zipState.total > 0 ? `Processing ${pct}%` : "Processing...";
      case "finalizing": return "Finalizing ZIP...";
      case "error": return "Retry Download";
      default: return "Download Reports";
    }
  }

  async function handleExport() {
    if (!year) return alert("Please select a specific year to export.")
    setIsExporting(true)
    try {
      let branchesData: any[] = []
      let fromB = 0
      while (true) {
        const { data, error } = await supabase.from("branches").select("id, bic, address, state, district, zone, branch_name, branch_category").order("bic", { ascending: true }).range(fromB, fromB + 999)
        if (error) throw error
        branchesData = branchesData.concat(data || [])
        if (!data || data.length < 1000) break
        fromB += 1000
      }

      // New-installation rows also show surveys already done in the following FY
      const nextYear = nextFinancialYear(year)
      const years = nextYear ? [year, nextYear] : [year]

      let surveysData: any[] = []
      let fromS = 0
      while (true) {
        const { data, error } = await supabase.from("surveys")
          .select("id, branch_id, bic, visit_date, district, financial_year")
          .in("financial_year", years)
          .order("id", { ascending: true })
          .range(fromS, fromS + 999)
        if (error) throw error
        surveysData = surveysData.concat(data || [])
        if (!data || data.length < 1000) break
        fromS += 1000
      }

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
            if (bic) {
              fallbackDatesMap.set(String(bic).trim().toUpperCase(), {
                date: row["Date"] || "",
                spd: row["Spd"] || "",
                earthing: row["Earthing"] || ""
              });
            }
          }
        }
      } catch (err) {
        console.warn("Could not fetch fallback dates excel", err);
      }

      const currentYearSurveysByBranchId = new Map<string, any>()
      const nextYearSurveysByBranchId = new Map<string, any>()
      
      for (const s of surveysData) {
        if (!s.branch_id) continue;
        if (s.financial_year === year) {
          if (!currentYearSurveysByBranchId.has(s.branch_id) || new Date(s.visit_date) > new Date(currentYearSurveysByBranchId.get(s.branch_id).visit_date)) {
            currentYearSurveysByBranchId.set(s.branch_id, s)
          }
        } else if (nextYear && s.financial_year === nextYear) {
          if (!nextYearSurveysByBranchId.has(s.branch_id) || new Date(s.visit_date) > new Date(nextYearSurveysByBranchId.get(s.branch_id).visit_date)) {
            nextYearSurveysByBranchId.set(s.branch_id, s)
          }
        }
      }

      const exportRows = (branchesData || []).map(b => {
        const nbic = String(b.bic || "").trim().toUpperCase()
        
        let finalDate = "";
        let spd = "";
        let earthing = "";
        let isSpecialNextYear = false;
        let isCompleted = false;

        if (b.branch_category === "existing_amc") {
          const survey = currentYearSurveysByBranchId.get(b.id);
          spd = "yes";
          earthing = "yes";
          if (survey) {
             finalDate = survey.visit_date;
          } else if (fallbackDatesMap.has(nbic)) {
             finalDate = fallbackDatesMap.get(nbic).date || "";
          }
          isCompleted = !!finalDate;
        } else if (b.branch_category === "new_installation") {
          const currentSurvey = currentYearSurveysByBranchId.get(b.id);
          const nextSurvey = nextYearSurveysByBranchId.get(b.id);
          
          if (currentSurvey) {
             finalDate = currentSurvey.visit_date;
             spd = "yes";
             earthing = "yes";
             isCompleted = true;
          } else if (nextSurvey) {
             finalDate = `NEW DATA - ${formatDateSafely(nextSurvey.visit_date)}`;
             spd = "";
             earthing = "";
             isSpecialNextYear = true;
             isCompleted = false; // Special rows go into group 2
          } else {
             finalDate = "";
             spd = "";
             earthing = "";
             isCompleted = false; // Unsurveyed goes into group 3
          }
        }

        // Status / Visit Date reflect only surveys shown on Records for the selected FY
        const inRecords = currentYearSurveysByBranchId.has(b.id)
        return {
          bic: b.bic, address: b.address, state: b.state, district: b.district, zone: b.zone,
          branch_name: b.branch_name, visit_date: inRecords ? finalDate : "", spd, earthing,
          status: inRecords ? "yes" : "no",
          _category: b.branch_category,
          _isCompleted: isCompleted,
          _isSpecialNextYear: isSpecialNextYear,
          _isPendingNewInstallation: b.branch_category === "new_installation" && !isCompleted
        }
      })

      exportRows.sort((a, b) => {
        if (a._category === "existing_amc" && b._category !== "existing_amc") return -1;
        if (a._category !== "existing_amc" && b._category === "existing_amc") return 1;

        if (a._category === "existing_amc") {
           if (a._isCompleted && !b._isCompleted) return -1;
           if (!a._isCompleted && b._isCompleted) return 1;
        } else {
           const getGroup = (r: any) => {
              if (r._isCompleted && !r._isSpecialNextYear) return 1;
              if (r._isSpecialNextYear) return 2;
              return 3;
           }
           const groupA = getGroup(a);
           const groupB = getGroup(b);
           if (groupA !== groupB) return groupA - groupB;
        }

        return String(a.bic || "").localeCompare(String(b.bic || ""));
      })

      exportExcel(exportRows, year)
    } catch (err) {
      console.error(err)
      alert("Failed to export data")
    } finally {
      setIsExporting(false)
    }
  }

  return (
    <>
      <div className="flex gap-2 items-center flex-wrap">
        {user?.role !== "visitor" && (
          <button
            onClick={() => setIsEditing(true)}
            className="h-10 px-4 rounded-xl border border-gray-200 bg-white text-gray-700 font-semibold text-sm hover:border-[#027D3F] hover:text-[#027D3F] transition-colors flex items-center justify-center gap-2"
          >
            <FiEdit3 size={16} />
            Edit excel sheet
          </button>
        )}

        <button
          onClick={handleExportImages}
          disabled={isActive || isExporting}
          className="h-10 px-4 rounded-xl border border-[#F0D9A8] text-[#854F0B] font-semibold text-sm hover:bg-[#FAEEDA] transition-colors flex items-center justify-center gap-2 disabled:opacity-50"
        >
          {isActive ? <FiLoader size={16} className="animate-spin" /> : <FiDownload size={16} />}
          {renderButtonText()}
        </button>

        <button
          onClick={handleExport}
          disabled={isExporting || isActive}
          className="h-10 px-4 rounded-xl bg-[#027D3F] hover:bg-[#02612f] text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors disabled:opacity-50"
        >
          {isExporting ? <FiLoader size={16} className="animate-spin" /> : <FiDownload size={16} />}
          {isExporting ? "Exporting..." : "Download Excel"}
        </button>
      </div>
      
      {isEditing && (
        <EditScheduleModal year={year} onClose={() => setIsEditing(false)} />
      )}
    </>
  )
}
