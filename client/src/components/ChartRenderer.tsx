import type { RefObject } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { ChartSpec } from "../types/analytics";
import { formatAxisTick, formatValue } from "../utils/exportUtils";

const DEFAULT_COLORS = ["#3b82f6", "#10b981", "#f59e0b", "#ef4444", "#8b5cf6"];

interface ChartRendererProps {
  chart: ChartSpec;
  chartRef: RefObject<HTMLDivElement>;
}

function truncateLabel(value: unknown, maxLen = 16): string {
  const s = String(value ?? "");
  return s.length > maxLen ? `${s.slice(0, maxLen - 1)}…` : s;
}

function safeTooltipFormat(
  value: number | string,
  yFormat: ChartSpec["yFormat"],
): string {
  const num = Number(value);
  if (!Number.isFinite(num)) return String(value);
  return formatValue(num, yFormat);
}

export function ChartRenderer({ chart, chartRef }: ChartRendererProps) {
  if (chart.data.length === 0) {
    return (
      <div
        ref={chartRef}
        className="rounded-xl bg-slate-950/80 border border-slate-800 p-4"
      >
        <h3 className="text-sm font-semibold text-slate-100 mb-2">{chart.title}</h3>
        <p className="text-xs text-slate-400 py-8 text-center">No chart data available.</p>
      </div>
    );
  }

  const angleLabels = chart.data.length > 5;

  return (
    <div
      ref={chartRef}
      className="rounded-xl bg-slate-950/80 border border-slate-800 p-4"
    >
      <h3 className="text-sm font-semibold text-slate-100 mb-3">{chart.title}</h3>
      <div className="overflow-x-auto">
      <div className={`h-72 ${chart.type === "bar" && chart.data.length > 6 ? "min-w-[520px] w-full" : "w-full"}`}>
        <ResponsiveContainer width="100%" height="100%">
          {chart.type === "line" ? (
            <LineChart data={chart.data} margin={{ top: 8, right: 18, left: 4, bottom: 16 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
              <XAxis
                dataKey={chart.xKey}
                stroke="#94a3b8"
                fontSize={11}
                tickLine={false}
              />
              <YAxis
                stroke="#94a3b8"
                fontSize={11}
                tickLine={false}
                tickFormatter={(v) => formatAxisTick(Number(v), chart.yFormat)}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: "#0f172a",
                  border: "1px solid #334155",
                  borderRadius: "8px",
                  fontSize: "12px",
                  color: "#f8fafc",
                }}
                formatter={(value: number | string) =>
                  safeTooltipFormat(value, chart.yFormat)
                }
              />
              <Legend wrapperStyle={{ fontSize: "12px" }} />
              {chart.series.map((s, idx) => (
                <Line
                  key={s.key}
                  type="monotone"
                  dataKey={s.key}
                  name={s.label}
                  stroke={s.color ?? DEFAULT_COLORS[idx % DEFAULT_COLORS.length]}
                  strokeWidth={2.5}
                  dot={{ r: 3 }}
                  activeDot={{ r: 5 }}
                />
              ))}
            </LineChart>
          ) : (
            <BarChart
              data={chart.data}
              margin={{ top: 8, right: 18, left: 4, bottom: angleLabels ? 36 : 16 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
              <XAxis
                dataKey={chart.xKey}
                stroke="#94a3b8"
                fontSize={11}
                tickLine={false}
                interval={0}
                angle={angleLabels ? -25 : 0}
                textAnchor={angleLabels ? "end" : "middle"}
                height={angleLabels ? 64 : 30}
                tickFormatter={(v) => truncateLabel(v, angleLabels ? 16 : 22)}
              />
              <YAxis
                stroke="#94a3b8"
                fontSize={11}
                tickLine={false}
                tickFormatter={(v) => formatAxisTick(Number(v), chart.yFormat)}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: "#0f172a",
                  border: "1px solid #334155",
                  borderRadius: "8px",
                  fontSize: "12px",
                  color: "#f8fafc",
                }}
                formatter={(value: number | string) =>
                  safeTooltipFormat(value, chart.yFormat)
                }
              />
              <Legend wrapperStyle={{ fontSize: "12px" }} />
              {chart.series.map((s, idx) => (
                <Bar
                  key={s.key}
                  dataKey={s.key}
                  name={s.label}
                  fill={s.color ?? DEFAULT_COLORS[idx % DEFAULT_COLORS.length]}
                  radius={[4, 4, 0, 0]}
                />
              ))}
            </BarChart>
          )}
        </ResponsiveContainer>
      </div>
      </div>
    </div>
  );
}
