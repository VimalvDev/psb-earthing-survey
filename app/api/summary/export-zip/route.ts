import { NextRequest, NextResponse } from "next/server";
import { requireUser } from "@/lib/server/require-user";
import { createAdminClient } from "@/lib/supabase/admin";
import { isSurveyPhotoUrl } from "@/lib/survey-photo-url";

export const dynamic = "force-dynamic";

// Returns the ZIP manifest ({ filename, url }[]); the browser fetches the photos from
// Supabase Storage directly (public bucket, CORS *) and builds the ZIP itself.
export async function GET(req: NextRequest) {
  const year = req.nextUrl.searchParams.get("year");
  if (!year) return new Response("No year provided", { status: 400 });

  const { caller, error: authError } = await requireUser();
  if (authError) return authError;
  const allowed = caller.engineer?.allowed_years;
  if (allowed && allowed.length > 0 && !allowed.includes(year)) {
    return new Response("Not authorized for year", { status: 403 });
  }

  const admin = createAdminClient();
  let surveys: { bic: string | null; site_photo: any }[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await admin
      .from("surveys")
      .select("bic, site_photo")
      .eq("financial_year", year)
      .eq("report_type", "amc")
      .order("bic", { ascending: true })
      .range(from, from + 999);
    if (error) return new Response("Failed to fetch surveys: " + error.message, { status: 500 });
    surveys = surveys.concat(data || []);
    if (!data || data.length < 1000) break;
  }

  const usedNames = new Set<string>();
  function uniqueFilename(bic: string, label: string, imgUrl: string): string {
    const urlFilename = imgUrl.split("?")[0].split("/").pop() || "";
    const extMatch = urlFilename.match(/\.(jpg|jpeg|png|webp|gif|bmp|tiff)$/i);
    const ext = extMatch ? extMatch[0].toLowerCase() : ".jpg";
    const base = label ? `${bic}-${label}` : bic;
    let name = `${base}${ext}`;
    for (let counter = 1; usedNames.has(name); counter++) name = `${base}-${counter}${ext}`;
    usedNames.add(name);
    return name;
  }

  const files: { filename: string; url: string }[] = [];
  const add = (bic: string, url: unknown, label: string) => {
    // Only hand out URLs inside our own photo bucket
    if (isSurveyPhotoUrl(url)) files.push({ filename: uniqueFilename(bic, label, url), url });
  };
  for (const s of surveys) {
    if (!s.site_photo) continue;
    const bic = String(s.bic || "unknown").trim().toUpperCase();
    if (typeof s.site_photo === "string") {
      add(bic, s.site_photo, "");
    } else {
      add(bic, s.site_photo.form, "form");
      add(bic, s.site_photo.site, "site");
      add(bic, s.site_photo.other, "other");
    }
  }

  return NextResponse.json({ files }, { headers: { "Cache-Control": "no-store" } });
}
