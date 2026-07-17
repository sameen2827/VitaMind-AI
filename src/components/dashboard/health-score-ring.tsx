"use client";

import { motion } from "framer-motion";

interface HealthScoreRingProps {
  score: number | null;
  size?: number;
}

export function HealthScoreRing({ score, size = 160 }: HealthScoreRingProps) {
  const stroke = 10;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - ((score ?? 0) / 100) * circumference;

  const getColor = () => {
    if (score === null) return "#94a3b8";
    if (score >= 80) return "#34d399";
    if (score >= 60) return "#22d3ee";
    if (score >= 40) return "#fbbf24";
    return "#f87171";
  };

  return (
    <div className="relative inline-flex items-center justify-center">
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="currentColor"
          strokeWidth={stroke}
          className="text-muted/40"
        />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={getColor()}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          initial={{ strokeDashoffset: circumference }}
          animate={{ strokeDashoffset: offset }}
          transition={{ duration: 1.2, ease: [0.25, 0.46, 0.45, 0.94] }}
        />
      </svg>
      <div className="absolute flex flex-col items-center">
        <motion.span
          className="text-4xl font-bold"
          initial={{ opacity: 0, scale: 0.5 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.3, duration: 0.5 }}
        >
          {score ?? "—"}
        </motion.span>
        <span className="text-xs text-muted-foreground">Wellness Score</span>
      </div>
    </div>
  );
}
