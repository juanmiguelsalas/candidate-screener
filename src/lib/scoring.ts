/** Returns a CSS class qualifier based on a numeric score 0-100. */
export function nivelPuntaje(p: number): "alto" | "medio" | "bajo" {
  if (p >= 75) return "alto";
  if (p >= 50) return "medio";
  return "bajo";
}
