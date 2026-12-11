import { DocumentRow, CandidateScoreRow, getStageMeta } from "./supabase";
import { anonymizeName, anonymizeEmail, anonymizePhone, anonymizePassport } from "./anonymize";

const FORMULA_PREFIX_RE = /^[=+\-@\t\r]/;

/**
 * Escapes a CSV field value: neutralizes formula injection prefixes, wraps in
 * quotes if it contains commas, quotes, or newlines, and doubles existing quotes.
 */
export function csvEscape(value: string | number | null | undefined): string {
  if (value == null) return "";
  let str = String(value);
  if (FORMULA_PREFIX_RE.test(str)) {
    str = `'${str}`;
  }
  if (str.includes(",") || str.includes('"') || str.includes("\n") || str.includes("\r")) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/**
 * Exports the given candidates and scores as a CSV file download.
 */
export function exportCandidatesCsv(
  candidates: DocumentRow[],
  scores: Record<string, CandidateScoreRow>,
  jobTitle: string | null,
  blindScreening?: boolean
) {
  const headers = [
    "Name",
    "Email",
    "Phone",
    "Passport",
    "Age",
    "Years Experience",
    "Education",
    "Skills",
    "Summary",
    "Stage",
    ...(jobTitle ? ["Score", "Strengths", "Flags", "Reasoning"] : []),
  ];
  const rows = candidates.map((c) => {
    const campos = c.campos;
    const score = scores[c.id];
    const stageMeta = getStageMeta(c.stage);

    const name = blindScreening ? anonymizeName(c.id) : (campos?.fullName ?? c.file_name);
    const email = blindScreening ? anonymizeEmail() : (campos?.email ?? "");
    const phone = blindScreening ? anonymizePhone() : (campos?.phone ?? "");
    const passport = blindScreening ? anonymizePassport() : (campos?.passport ?? "");
    const age = blindScreening ? "[Redacted]" : (campos?.age ?? "");

    const base = [
      csvEscape(name),
      csvEscape(email),
      csvEscape(phone),
      csvEscape(passport),
      csvEscape(age),
      csvEscape(campos?.yearsExperience),
      csvEscape(campos?.educationLevel),
      csvEscape((campos?.skills ?? []).join(", ")),
      csvEscape(blindScreening ? "[Redacted]" : campos?.summary),
      csvEscape(stageMeta.label),
    ];

    if (jobTitle) {
      base.push(
        csvEscape(score?.score),
        csvEscape(blindScreening ? "[Redacted]" : score?.strengths),
        csvEscape(blindScreening ? "[Redacted]" : score?.flags),
        csvEscape(blindScreening ? "[Redacted]" : score?.reasoning)
      );
    }

    return base.join(",");
  });

  const csv = [headers.join(","), ...rows].join("\r\n");
  const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  const datePart = new Date().toISOString().slice(0, 10);
  const safeTitle = jobTitle ? `_${jobTitle.replace(/[^a-zA-Z0-9]/g, "_")}` : "";
  a.download = `candidates${safeTitle}_${datePart}.csv`;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => {
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }, 1000);
}
