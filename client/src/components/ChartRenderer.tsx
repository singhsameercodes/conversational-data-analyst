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

export function ChartRenderer({ chart, chartRef }: ChartRendererProps) {
  return (
    <div
      ref={chartRef}
      className="rounded-xl bg-slate-950/80 border border-slate-800 p-4"
    >
      <h3 className="text-sm font-semibold text-slate-100 mb-3">{chart.title}</h3>
      <div className="h-72 w-full">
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
                  formatValue(Number(value), chart.yFormat)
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
            <BarChart data={chart.data} margin={{ top: 8, right: 18, left: 4, bottom: 28 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
              <XAxis
                dataKey={chart.xKey}
                stroke="#94a3b8"
                fontSize={11}
                tickLine={false}
                interval={0}
                angle={chart.data.length > 5 ? -20 : 0}
                textAnchor={chart.data.length > 5 ? "end" : "middle"}
                height={chart.data.length > 5 ? 56 : 30}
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
                  formatValue(Number(value), chart.yFormat)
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
  );
}
