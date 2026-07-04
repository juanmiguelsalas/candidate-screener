/** Returns a CSS class qualifier based on a numeric score 0-100. */
export function getScoreLevel(p: number): "high" | "medium" | "low" {
  if (p >= 75) return "high";
  if (p >= 50) return "medium";
  return "low";
}
