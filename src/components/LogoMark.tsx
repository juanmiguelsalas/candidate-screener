export type LogoVariant = "redacted-sheet" | "ranked-stack" | "notched-cs";

interface LogoMarkProps {
  variant?: LogoVariant;
  size?: number;
}

/** Flat geometric brand mark for Candidate Screener. */
export default function LogoMark({ variant = "redacted-sheet", size = 56 }: LogoMarkProps) {
  if (variant === "ranked-stack") {
    return (
      <svg width={size} height={size} viewBox="0 0 56 56" fill="none" xmlns="http://www.w3.org/2000/svg">
        <rect width="56" height="56" fill="#0d060b" />
        <rect x="8" y="10" width="40" height="9" fill="#ff488b" />
        <rect x="8" y="23" width="29" height="9" fill="#ffffff" />
        <rect x="8" y="36" width="18" height="9" fill="#470c35" />
      </svg>
    );
  }

  if (variant === "notched-cs") {
    return (
      <svg width={size} height={size} viewBox="0 0 56 56" fill="none" xmlns="http://www.w3.org/2000/svg">
        <polygon points="0,0 40,0 56,16 56,56 0,56" fill="#ffffff" />
        <polygon points="40,0 56,0 56,16" fill="#ff488b" />
        <text
          x="26"
          y="36"
          textAnchor="middle"
          fontFamily="'Albert Sans', system-ui, sans-serif"
          fontWeight="700"
          fontSize="21"
          fill="#0d060b"
          letterSpacing="-1"
        >
          CS
        </text>
      </svg>
    );
  }

  // Default: "redacted-sheet"
  return (
    <svg width={size} height={size} viewBox="0 0 56 56" fill="none" xmlns="http://www.w3.org/2000/svg">
      <polygon points="8,4 38,4 48,14 48,52 8,52" fill="#ffffff" />
      <polygon points="38,4 38,14 48,14" fill="#470c35" />
      <rect x="13" y="19" width="30" height="8" fill="#ff488b" />
      <rect x="13" y="32" width="24" height="4" fill="#0d060b" />
      <rect x="13" y="39" width="16" height="4" fill="#0d060b" />
    </svg>
  );
}
