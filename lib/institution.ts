// Reporting aliases only. Never infer eligibility or fees from free text.
const brand = "Pak-Turk Maarif";
const aliases: [string, string[]][] = [
  [brand, ["pakturk", "pak turk", "pak turk maarif", "maarif", "ptmis", "ptmisc", "ptm international schools"]],
  ["Beaconhouse School System", ["beaconhouse", "beacon house", "bss"]],
  ["The City School", ["city school", "tcs"]],
  ["Peshawar Model School", ["peshawar model schools"]],
  ["Army Public School", ["army public schools", "aps", "apsacs", "aps and c"]],
  ["Roots Millennium Schools", ["the millennium schools", "roots millennium", "rms"]],
  ["Roots International Schools", ["roots international", "ris"]],
  ["Future World School", ["future world", "fws"]],
  ["University of Peshawar", ["uop", "peshawar university"]],
  ["National University of Sciences and Technology", ["nust"]],
  ["Lahore University of Management Sciences", ["lums"]],
  ["Ghulam Ishaq Khan Institute", ["giki"]],
  ["Institute of Management Sciences", ["imsciences", "im sciences"]],
  ["Khyber Medical University", ["kmu"]],
];

function key(value: string) {
  return value.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase()
    .replace(/\./g, "").replace(/&/g, " and ").replace(/[^\p{L}\p{N}]+/gu, " ").trim();
}

const names = new Map(aliases.flatMap(([name, variants]) =>
  [name, ...variants].map(v => [key(v), name] as const)));

export function institutionName(value: string, type = "") {
  if (value === "Private Delegation") return value;
  if (type === "School Delegate" || type === "Maarif Observer") return brand;
  const normalized = key(value);
  const exact = names.get(normalized);
  if (exact) return exact;
  // Match known campus suffixes without guessing from arbitrary initials.
  const base = normalized.replace(/(?: (?:hayatabad|abdara|peshawar|islamabad|lahore|karachi|rawalpindi|mardan|boys|girls|main|campus|branch|phase [0-9]+))+$/, "");
  if (/\b(?:pak ?turk|maarif international schools?)\b/.test(normalized)) return brand;
  return names.get(base) ?? value.trim().replace(/\s+/g, " ");
}

export function campusName(value: string) {
  return value.replace(/\bpak[\s.\-‐‑–—_]*t[uü]rk\b/gi, "")
    .replace(/\b(maarif|ptmis|ptmisc)\b/gi, "")
    .replace(/\b(international\s+)?schools?(\s*(&|and)\s*colleges?)?\b/gi, "")
    .replace(/\bcampus\b/gi, "").replace(/^[\s.,:–—-]+|[\s.,:–—-]+$/g, "")
    .replace(/\s+/g, " ");
}

export function registrationInstitution(value: string, maarif: boolean) {
  if (!maarif) return value;
  const campus = campusName(value);
  return campus ? `${brand} - ${campus} Campus` : brand;
}

export function affiliationError(value: string, maarif: boolean, validate: (s: string) => string) {
  if (!maarif) return validate(value);
  if (!value.trim()) return "";
  return validate(campusName(value)) || validate(registrationInstitution(value, true))
    ? "Enter your campus name, for example Hayatabad, or leave this blank." : "";
}

export function reportedCampus(value: string, type: string) {
  return institutionName(value, type) === brand ? campusName(value) : "";
}
