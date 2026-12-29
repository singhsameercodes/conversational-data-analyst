import { toPng } from "html-to-image";
import type { AnalyticsResponse, TableSpec } from "../types/analytics";

export function formatValue(
  value: string | number | null | undefined,
  format: "text" | "number" | "currency" | "percent",
): string {
  if (value === null || value === undefined) return "—";
  if (format === "text" || typeof value !== "number") return String(value);
  if (format === "currency") {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      maximumFractionDigits: 0,
    }).format(value);
  }
  if (format === "percent") return `${value.toFixed(1)}%`;
  return new Intl.NumberFormat("en-IN").format(value);
}

export function formatAxisTick(
  value: number,
  format: "number" | "currency" | "percent",
): string {
  if (format === "percent") return `${value}%`;
  if (format === "currency") {
    if (value >= 10000000) return `₹${(value / 10000000).toFixed(1)}Cr`;
    if (value >= 100000) return `₹${(value / 100000).toFixed(1)}L`;
    if (value >= 1000) return `₹${(value / 1000).toFixed(0)}k`;
    return `₹${value}`;
  }
  if (value >= 1000) return `${(value / 1000).toFixed(1)}k`;
  return String(value);
}

export function tableToCsv(table: TableSpec): string {
  const escape = (v: string | number | null | undefined): string => {
    const s = v === null || v === undefined ? "" : String(v);
    return /[",\n]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s;
  };
  const header = table.columns.map((c) => escape(c.label)).join(",");
  const lines = table.rows.map((row) =>
    table.columns.map((c) => escape(row[c.key])).join(","),
  );
  return [header, ...lines].join("\n");
}

export async function copyText(text: string): Promise<void> {
  await navigator.clipboard.writeText(text);
}

export async function copyJson(response: AnalyticsResponse): Promise<void> {
  await navigator.clipboard.writeText(JSON.stringify(response, null, 2));
}

export async function copyOrDownloadChartPng(
  element: HTMLElement | null,
  filename = "banking-chart.png",
): Promise<"copied" | "downloaded"> {
  if (!element) throw new Error("Chart element not found.");
  const dataUrl = await toPng(element, {
    backgroundColor: "#0f172a",
    pixelRatio: 2,
  });

  if ("ClipboardItem" in window && navigator.clipboard?.write) {
    try {
      const blob = await (await fetch(dataUrl)).blob();
      await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
      return "copied";
    } catch {
      // Fallback to direct download below when clipboard image API is blocked
    }
  }

  const link = document.createElement("a");
  link.href = dataUrl;
  link.download = filename;
  link.click();
  return "downloaded";
}
