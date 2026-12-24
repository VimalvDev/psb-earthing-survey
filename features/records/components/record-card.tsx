"use client";

import { memo } from "react";
import Link from "next/link";
import {
  FiMapPin,
  FiCalendar,
  FiUser,
  FiImage,
  FiCheck,
  FiClock,
  FiExternalLink,
} from "react-icons/fi";
import { Flag } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { surveyDetailQuery } from "@/features/records/queries";
import {
  SurveyRecord,
  STATUS_CONFIG,
  formatDate,
  formatDateTimeShort,
  getStatusFromRecord,
} from "@/features/records/types";

interface RecordCardProps {
  record: SurveyRecord;
  index: number;
  selectionMode?: boolean;
  isSelected?: boolean;
  selectionRank?: number;
  onToggleSelect?: (record: SurveyRecord) => void;
}

/** Memoized: the Records page re-renders on every search keystroke, the cards need not. */
export const RecordCard = memo(function RecordCard({
  record,
  selectionMode = false,
  isSelected = false,
  selectionRank,
  onToggleSelect,
}: RecordCardProps) {
  const queryClient = useQueryClient();
  const prefetch = () => queryClient.prefetchQuery(surveyDetailQuery(record.survey_id));
  const status = getStatusFromRecord(record);
  const config = status ? STATUS_CONFIG[status] : null;
  const hasPhoto = !!(record.site_photo?.form || record.site_photo?.site);
  const photoUrl = record.site_photo?.form || record.site_photo?.site || null;
  const isRecordFlagged =
    record.overall_status === "Flagged" || record.overall_status === "Fail";

  const rowClassName = `group relative flex flex-col @3xl:flex-row @3xl:items-center gap-3 @3xl:gap-4 overflow-hidden border-b p-3 @3xl:py-3 @3xl:px-4 transition-colors duration-150 ${
    selectionMode && isSelected
      ? "border-[#B9DEC8] bg-[#E8F5EE]/70 hover:bg-[#E8F5EE]"
      : isRecordFlagged
      ? "border-red-100 bg-red-50/20 hover:bg-red-50"
      : "border-gray-100 bg-white hover:bg-gray-50"
  }`;

  const innerContent = (
    <div className="flex items-start @3xl:items-center gap-3 @3xl:gap-4 w-full">
      {/* Selection checkbox (Admin selection mode only) */}
      {selectionMode && (
        <div className="flex items-center gap-2 shrink-0 pt-1 @3xl:pt-0">
          <span
            role="checkbox"
            aria-checked={isSelected}
            className={`w-5 h-5 rounded border flex items-center justify-center transition-colors ${
              isSelected
                ? "bg-[#027D3F] border-[#027D3F] text-white"
                : "bg-white border-gray-300 group-hover:border-[#027D3F]"
            }`}
          >
            {isSelected && <FiCheck size={12} strokeWidth={3} />}
          </span>
          {typeof selectionRank === "number" && (
            <span className="inline-flex items-center rounded bg-gray-900/5 px-1.5 py-0.5 text-[10px] font-mono font-semibold text-gray-600">
              #{selectionRank}
            </span>
          )}
        </div>
      )}

      {/* Photo thumbnail */}
      <div
        className={`w-12 h-12 @3xl:w-10 @3xl:h-10 shrink-0 rounded border flex items-center justify-center ${
          hasPhoto
            ? isRecordFlagged
              ? "border-red-200"
              : "border-gray-200"
            : isRecordFlagged
            ? "border-dashed border-red-200 bg-red-50/50"
            : "border-dashed border-gray-200 bg-gray-50"
        }`}
      >
        {photoUrl ? (
          // shortcut: the full photo (~90 KB) scaled into a 48px box; small copies need paid
          // Supabase image resizing or thumbnails made at upload, if lists ever feel heavy
          <img
            src={photoUrl}
            alt="Form"
            width={48}
            height={48}
            loading="lazy"
            decoding="async"
            className="w-full h-full object-cover rounded-[3px]"
          />
        ) : (
          <FiImage
            size={16}
            className={isRecordFlagged ? "text-red-300" : "text-gray-300"}
          />
        )}
      </div>

      {/* Main content */}
      <div className="flex-1 min-w-0 flex flex-col @3xl:flex-row @3xl:items-center gap-2 @3xl:gap-6">
        {/* Primary Identifiers */}
        <div className="min-w-0 flex flex-col @3xl:w-[240px] shrink-0">
          <div className="flex items-center gap-1.5">
            {isRecordFlagged && (
              <Flag size={12} className="text-red-500 fill-red-100 shrink-0" />
            )}
            <p
              className={`text-[13px] font-bold truncate transition-colors leading-tight ${
                isRecordFlagged
                  ? "text-red-900 group-hover:text-red-700"
                  : "text-gray-900 group-hover:text-[#027D3F]"
              }`}
            >
              {record.bic?.toUpperCase() ?? "—"}
            </p>
            {selectionMode && record.financial_year && (
              <span className="inline-flex items-center rounded border border-gray-200 bg-white px-1.5 py-0.5 text-[10px] font-semibold text-gray-600 shrink-0">
                FY {record.financial_year}
              </span>
            )}
          </div>
          <p className="text-[12px] text-gray-500 truncate leading-tight mt-0.5 font-medium">
            {record.branch_name ?? "Unknown Branch"}
          </p>
        </div>

        {/* Meta details */}
        <div className="flex-1 flex flex-wrap @3xl:flex-nowrap items-center gap-x-4 gap-y-1 text-[12px] text-gray-500">
          {(record.district || record.state) && (
            <span className="flex items-center gap-1.5 truncate @3xl:w-[200px] shrink-0">
              <FiMapPin size={12} className="text-gray-400 shrink-0" />
              <span className="truncate">
                {[record.district, record.state].filter(Boolean).join(", ")}
              </span>
            </span>
          )}
          {record.visit_date && (
            <span className="flex items-center gap-1.5 shrink-0 whitespace-nowrap">
              <FiCalendar size={12} className="text-gray-400 shrink-0" />
              {formatDate(record.visit_date)}
            </span>
          )}
          {selectionMode && record.created_at && (
            <span
              className="flex items-center gap-1.5 shrink-0 whitespace-nowrap text-[11px] text-gray-500 font-medium"
              title={`created_at: ${record.created_at}`}
            >
              <FiClock size={11} className="text-gray-400 shrink-0" />
              {formatDateTimeShort(record.created_at)}
            </span>
          )}
          <span className="hidden lg:flex items-center gap-1.5 shrink-0 whitespace-nowrap ml-auto">
            <FiUser size={12} className="text-gray-400 shrink-0" />
            {record.surveyor_name || record.surveyor_emp_id}
          </span>
        </div>

        {/* Status badge + optional View link in selection mode */}
        <div className="shrink-0 flex items-center justify-end gap-2 @3xl:w-[120px] mt-1 @3xl:mt-0">
          {config && status && (
            <span
              className={`inline-flex items-center rounded border px-2 py-0.5 text-[11px] font-bold uppercase tracking-wider ${config.badge}`}
            >
              {config.label}
            </span>
          )}
          {selectionMode && (
            <Link
              href={`/dashboard/records/${record.survey_id}`}
              target="_blank"
              onClick={(e) => e.stopPropagation()}
              title="Open record in new tab"
              className="p-1.5 rounded-md text-gray-400 hover:text-[#027D3F] hover:bg-white transition-colors"
            >
              <FiExternalLink size={13} />
            </Link>
          )}
        </div>
      </div>
    </div>
  );

  return (
    // Fades in at once (no stagger), so no card waits on the ones above it. A container: the card
    // lays out by its own width (one row from 768px), not the screen's, so it fits beside the filters
    <div className="motion-fade @container">
      {selectionMode ? (
        <div
          role="button"
          tabIndex={0}
          onClick={() => onToggleSelect?.(record)}
          onKeyDown={(e) => {
            if (e.key === " " || e.key === "Enter") {
              e.preventDefault();
              onToggleSelect?.(record);
            }
          }}
          className={`${rowClassName} cursor-pointer select-none outline-none focus-visible:ring-2 focus-visible:ring-[#027D3F]`}
        >
          {innerContent}
        </div>
      ) : (
        <Link
          href={`/dashboard/records/${record.survey_id}`}
          className={rowClassName}
          // Start loading the report as soon as the pointer or keyboard lands on it
          onMouseEnter={prefetch}
          onFocus={prefetch}
          onTouchStart={prefetch}
        >
          {innerContent}
        </Link>
      )}
    </div>
  );
})
