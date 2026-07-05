import { useEffect, useState } from "react";
import { getScoreLevel } from "../lib/scoring";

interface Props {
  score: number | null | undefined;
  size?: "sm" | "lg";
  status?: string;
}

export default function ScoreRing({ score, size = "sm", status }: Props) {
  const [animatedValue, setAnimatedValue] = useState(0);

  const parsedScore = score != null ? Math.min(100, Math.max(0, score)) : null;
  const level = parsedScore !== null ? getScoreLevel(parsedScore) : "low";

  // Trigger radial fill animation on mount/score update
  useEffect(() => {
    if (parsedScore !== null) {
      const timer = setTimeout(() => {
        setAnimatedValue(parsedScore);
      }, 50);
      return () => clearTimeout(timer);
    }
  }, [parsedScore]);

  // Dimension settings
  const dimensions =
    size === "lg"
      ? { sizePx: 80, stroke: 6, r: 34, centerTextSize: "20px" }
      : { sizePx: 38, stroke: 3, r: 16, centerTextSize: "11px" };

  const circumference = 2 * Math.PI * dimensions.r;
  const strokeDashoffset =
    parsedScore !== null
      ? circumference - (animatedValue / 100) * circumference
      : circumference;

  if (status === "processing" || parsedScore === null) {
    return (
      <div className={`score-ring-loader score-ring--${size}`} title="Analyzing score…">
        <svg
          width={dimensions.sizePx}
          height={dimensions.sizePx}
          viewBox={`0 0 ${dimensions.sizePx} ${dimensions.sizePx}`}
        >
          <circle
            cx={dimensions.sizePx / 2}
            cy={dimensions.sizePx / 2}
            r={dimensions.r}
            className="score-ring-track"
            strokeWidth={dimensions.stroke}
          />
          <circle
            cx={dimensions.sizePx / 2}
            cy={dimensions.sizePx / 2}
            r={dimensions.r}
            className="score-ring-progress score-ring-progress--loading"
            strokeWidth={dimensions.stroke}
            strokeDasharray={circumference}
            strokeDashoffset={circumference * 0.7}
          />
        </svg>
        <span className="score-ring-text">…</span>
      </div>
    );
  }

  return (
    <div className={`score-ring score-ring--${size} score-ring--${level}`} title={`AI Fit Score: ${parsedScore}/100`}>
      <svg
        width={dimensions.sizePx}
        height={dimensions.sizePx}
        viewBox={`0 0 ${dimensions.sizePx} ${dimensions.sizePx}`}
      >
        <circle
          cx={dimensions.sizePx / 2}
          cy={dimensions.sizePx / 2}
          r={dimensions.r}
          className="score-ring-track"
          strokeWidth={dimensions.stroke}
        />
        <circle
          cx={dimensions.sizePx / 2}
          cy={dimensions.sizePx / 2}
          r={dimensions.r}
          className="score-ring-progress"
          strokeWidth={dimensions.stroke}
          strokeDasharray={circumference}
          strokeDashoffset={strokeDashoffset}
          strokeLinecap="round"
          transform={`rotate(-90 ${dimensions.sizePx / 2} ${dimensions.sizePx / 2})`}
        />
      </svg>
      <span className="score-ring-text" style={{ fontSize: dimensions.centerTextSize }}>
        {parsedScore}
      </span>
    </div>
  );
}
