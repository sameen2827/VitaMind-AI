"use client";

import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  ArcElement,
  Filler,
  Tooltip,
  Legend,
} from "chart.js";
import { Line, Bar, Doughnut } from "react-chartjs-2";
import { GlassCard } from "@/components/shared/glass-card";
import { chartTextAlternative } from "@/lib/accessibility/helpers";

ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  ArcElement,
  Filler,
  Tooltip,
  Legend,
);

const chartDefaults = {
  responsive: true,
  maintainAspectRatio: false,
  plugins: {
    legend: { display: false },
  },
  scales: {
    x: {
      grid: { display: false },
      ticks: { color: "rgba(148,163,184,0.8)", font: { size: 11 } },
    },
    y: {
      grid: { color: "rgba(148,163,184,0.1)" },
      ticks: { color: "rgba(148,163,184,0.8)", font: { size: 11 } },
    },
  },
};

interface ChartWrapperProps {
  title: string;
  type: "line" | "bar" | "doughnut";
  labels: string[];
  data: number[];
  color?: string;
  secondData?: number[];
  secondLabel?: string;
}

export function ChartWrapper({
  title,
  type,
  labels,
  data,
  color = "#10b981",
  secondData,
  secondLabel,
}: ChartWrapperProps) {
  const gradientFill = color + "33";

  const datasets = [
    {
      label: title,
      data,
      borderColor: color,
      backgroundColor: type === "line" ? gradientFill : color + "99",
      fill: type === "line",
      tension: 0.4,
      borderRadius: type === "bar" ? 8 : undefined,
    },
  ];

  if (secondData) {
    datasets.push({
      label: secondLabel ?? "Secondary",
      data: secondData,
      borderColor: "#8b5cf6",
      backgroundColor: "#8b5cf633",
      fill: type === "line",
      tension: 0.4,
      borderRadius: type === "bar" ? 8 : undefined,
    });
  }

  const chartData = { labels, datasets };

  return (
    <GlassCard className="p-5">
      <h3 className="mb-4 text-sm font-semibold text-muted-foreground">{title}</h3>
      <div className="h-[200px]">
        {type === "line" && <Line data={chartData} options={chartDefaults} />}
        {type === "bar" && <Bar data={chartData} options={chartDefaults} />}
        {type === "doughnut" && (
          <Doughnut
            data={chartData}
            options={{
              ...chartDefaults,
              scales: undefined,
              cutout: "70%",
            }}
          />
        )}
      </div>
      <details className="mt-3 text-sm">
        <summary className="cursor-pointer font-medium">View accessible data summary</summary>
        <p className="mt-2 text-muted-foreground">{chartTextAlternative(title, labels, data)}</p>
        <table className="mt-2 w-full text-left">
          <caption className="sr-only">{title} data</caption>
          <thead><tr><th scope="col">Label</th><th scope="col">Value</th></tr></thead>
          <tbody>{labels.map((label, index) => (
            <tr key={`${label}-${index}`}><th scope="row">{label}</th><td>{data[index] ?? "—"}</td></tr>
          ))}</tbody>
        </table>
      </details>
    </GlassCard>
  );
}
