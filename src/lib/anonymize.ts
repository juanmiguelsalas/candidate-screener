/**
 * Helpers for anonymizing candidate details in Blind Screening mode.
 */

/**
 * Returns a stable, short candidate identifier based on their ID.
 * Example: Candidate-a8f2
 */
export function anonymizeName(id: string): string {
  const shortId = id.split("-")[0]?.slice(0, 4) || "anon";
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
  const shortId = id.split("-")[0]?.slice(0, 2).toUpperCase() || "C";
  return `C${shortId}`;
}
