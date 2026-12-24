export const ALL_STATES = [
  { key: "Andhra Pradesh", label: "Andhra Pradesh" },
  { key: "Arunachal Pradesh", label: "Arunachal Pradesh" },
  { key: "Assam", label: "Assam" },
  { key: "Bihar", label: "Bihar" },
  { key: "Chandigarh", label: "Chandigarh" },
  { key: "Chhattisgarh", label: "Chhattisgarh" },
  { key: "Delhi", label: "Delhi" },
  { key: "Goa", label: "Goa" },
  { key: "Gujarat", label: "Gujarat" },
  { key: "Haryana", label: "Haryana" },
  { key: "Himachal Pradesh", label: "Himachal Pradesh" },
  { key: "Jammu & Kashmir", label: "Jammu & Kashmir" },
  { key: "Jharkhand", label: "Jharkhand" },
  { key: "Karnataka", label: "Karnataka" },
  { key: "Ladakh", label: "Ladakh" },
  { key: "Kerala", label: "Kerala" },
  { key: "Madhya Pradesh", label: "Madhya Pradesh" },
  { key: "Maharashtra", label: "Maharashtra" },
  { key: "Manipur", label: "Manipur" },
  { key: "Meghalaya", label: "Meghalaya" },
  { key: "Mizoram", label: "Mizoram" },
  { key: "Nagaland", label: "Nagaland" },
  { key: "Odisha", label: "Odisha" },
  { key: "Puducherry", label: "Puducherry" },
  { key: "Punjab", label: "Punjab" },
  { key: "Rajasthan", label: "Rajasthan" },
  { key: "Sikkim", label: "Sikkim" },
  { key: "Tamil Nadu", label: "Tamil Nadu" },
  { key: "Telangana", label: "Telangana" },
  { key: "Tripura", label: "Tripura" },
  { key: "Uttar Pradesh", label: "Uttar Pradesh" },
  { key: "Uttarakhand", label: "Uttarakhand" },
  { key: "West Bengal", label: "West Bengal" }
];

export const STATE_ALIASES: Record<string, string> = {
  "jammu kashmir": "Jammu & Kashmir",
  "jammu and kashmir": "Jammu & Kashmir",
  "vishakhapatnam (andhera pradesh)": "Andhra Pradesh",
  "agartala (tripura)": "Tripura",
  "shillong (meghalaya)": "Meghalaya",
  "ranchi (jharkhand)": "Jharkhand",
  "raipur (chattsgarsh)": "Chhattisgarh",
  "pondey cherry": "Puducherry",
  "pondicherry": "Puducherry",
  "pondi cherry": "Puducherry",
  "ladakh": "Ladakh",
  "leh": "Ladakh",
  "leh ladakh": "Ladakh",
  "leh (ladakh)": "Ladakh",
  "patna (bihar)": "Bihar",
  "panji (goa)": "Goa",
  "mumbai": "Maharashtra",
  "ludhiyana (punjab)": "Punjab",
  "kolkata": "West Bengal",
  "kohima ( nagaland)": "Nagaland",
  "kochi (kerala)": "Kerala",
  "jaipur (rajasthan)": "Rajasthan",
  "itanagar": "Arunachal Pradesh",
  "hyderabad": "Telangana",
  "parwanoo (himachal pradesh)": "Himachal Pradesh",
  "guwahti (assam)": "Assam",
  "gurugram/gurgao (haryana)": "Haryana",
  "gangtok (sikkim)": "Sikkim",
  "dehradun (uk)": "Uttarakhand",
  "chennai": "Tamil Nadu",
  "bhubneshwar (odisha)": "Odisha",
  "bhopal": "Madhya Pradesh",
  "banglore": "Karnataka",
  "ahemdabad": "Gujarat",
};

export function getStateAliases(normalizedState: string): string[] {
  const aliases = [normalizedState];
  for (const [alias, target] of Object.entries(STATE_ALIASES)) {
    if (target.toLowerCase() === normalizedState.toLowerCase()) {
      aliases.push(alias);
    }
  }
  return aliases;
}

// Short forms people type for a state; only matched as the whole field, never inside an address,
// where two letters like "as" or "or" are ordinary words.
const SHORT_FORMS: Record<string, string> = {
  up: "Uttar Pradesh", mp: "Madhya Pradesh", hp: "Himachal Pradesh", wb: "West Bengal", tn: "Tamil Nadu",
  ap: "Andhra Pradesh", ar: "Arunachal Pradesh", jk: "Jammu & Kashmir", "j and k": "Jammu & Kashmir",
  uk: "Uttarakhand", ua: "Uttarakhand", uttaranchal: "Uttarakhand", cg: "Chhattisgarh", ct: "Chhattisgarh",
  chattisgarh: "Chhattisgarh", mh: "Maharashtra", gj: "Gujarat", rj: "Rajasthan", pb: "Punjab", hr: "Haryana",
  dl: "Delhi", "new delhi": "Delhi", "nct of delhi": "Delhi", br: "Bihar", jh: "Jharkhand", ka: "Karnataka",
  kl: "Kerala", od: "Odisha", orissa: "Odisha", ts: "Telangana", tg: "Telangana", ga: "Goa", py: "Puducherry",
  ch: "Chandigarh", la: "Ladakh",
}

// Lowercase, "&" read as "and", dots dropped: "J&K" → "j and k", "U.P." → "up"
const norm = (s: string) => s.toLowerCase().replace(/&/g, " and ").replace(/\./g, "").replace(/\s+/g, " ").trim()

const FULL = new Map<string, string>()
for (const st of ALL_STATES) FULL.set(norm(st.label), st.label)
for (const [alias, label] of Object.entries(STATE_ALIASES)) FULL.set(norm(alias), label)
const SHORT_MAP = new Map(Object.entries(SHORT_FORMS).map(([k, v]) => [norm(k), v]))
// "U P" as well as "UP"
const SHORT = { get: (s: string) => SHORT_MAP.get(s) ?? SHORT_MAP.get(s.replace(/ /g, "")) }
// Placeholders that mean "no state"
const BLANK = new Set(["", "none", "na", "n/a", "nil", "null", "-", "not set", "state not set", "state missing"])

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
// Longest names first, so "west bengal" is found before a shorter name inside it
const IN_ADDRESS = [...FULL.entries()]
  .sort((a, b) => b[0].length - a[0].length)
  .map(([name, label]) => [new RegExp(`(^|[^a-z])${escape(name)}([^a-z]|$)`), label] as const)

/** The states an address names (full names and the city names in STATE_ALIASES). */
function statesInAddress(address: string): Set<string> {
  let text = norm(address)
  const found = new Set<string>()
  for (const [re, label] of IN_ADDRESS) {
    if (re.test(text)) {
      found.add(label)
      text = text.replace(re, " ")
    }
  }
  return found
}

/**
 * One spelling per state, as stored: "UP", "u.p.", "Uttar Pradesh (UP)" → "UTTAR PRADESH";
 * "J&K", "JK", "Jammu and Kashmir" → "JAMMU & KASHMIR". A blank or "NONE" state is taken from the
 * address when the address names exactly one state. Returns null when it cannot tell.
 * "AP" is Andhra Pradesh unless the address names Arunachal Pradesh.
 */
export function normalizeState(state: string | null | undefined, address?: string | null): string | null {
  const raw = norm(state ?? "")
  const fromAddress = address ? statesInAddress(address) : new Set<string>()
  const only = fromAddress.size === 1 ? [...fromAddress][0] : null
  const pick = (label: string | undefined) => label?.toUpperCase() ?? null

  if (BLANK.has(raw)) return pick(only ?? undefined)
  if (raw === "ap" && fromAddress.has("Arunachal Pradesh")) return "ARUNACHAL PRADESH"
  const direct = FULL.get(raw) ?? SHORT.get(raw)
  if (direct) return pick(direct)
  // "Lucknow (UP)", "Uttar Pradesh (UP)": try the words inside and outside the brackets
  const inner = raw.match(/\(([^)]*)\)/)?.[1]?.trim()
  const outer = raw.replace(/\([^)]*\)/g, "").trim()
  for (const part of [inner, outer]) {
    const label = part ? FULL.get(part) ?? SHORT.get(part) : undefined
    if (label) return pick(label)
  }
  const named = statesInAddress(state ?? "")
  return named.size === 1 ? pick([...named][0]) : null
}
