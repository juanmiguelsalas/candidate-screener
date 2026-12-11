/**
 * Helpers for anonymizing candidate details in Blind Screening mode.
 */

/**
 * Returns a stable, short candidate identifier based on their ID.
 * Example: Candidate-a8f2
 */
export function anonymizeName(id: string): string {
  // L-4 fix: use last UUID segment (12 hex chars) and take 6 chars
  // for 16M+ combinations vs. the old 65k from first segment's 4 chars.
  const parts = id.split("-");
  const shortId = (parts[parts.length - 1] ?? id).slice(0, 6).toUpperCase() || "ANON";
  return `Candidate-${shortId}`;
}

/**
 * Returns anonymized text for email.
 */
export function anonymizeEmail(): string {
  return "[Redacted]";
}

/**
 * Returns anonymized text for phone.
 */
export function anonymizePhone(): string {
  return "[Redacted]";
}

/**
 * Returns anonymized text for passport.
 */
export function anonymizePassport(): string {
  return "[Redacted]";
}

/**
 * Returns a stable avatar initials based on the candidate's ID.
 */
export function anonymizeAvatar(id: string): string {
  const parts = id.split("-");
  const shortId = (parts[parts.length - 1] ?? id).slice(0, 2).toUpperCase() || "C";
  return `C${shortId}`;
}
