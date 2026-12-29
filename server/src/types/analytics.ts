import { z } from "zod";

export const KpiCardSchema = z.object({
  label: z.string(),
  value: z.string(),
  hint: z.string().optional(),
});

export const ChartSeriesSchema = z.object({
  key: z.string(),
  label: z.string(),
  color: z.string().optional(),
});

export const ChartSpecSchema = z.object({
  type: z.enum(["bar", "line"]),
  title: z.string(),
  xKey: z.string(),
  yFormat: z.enum(["number", "currency", "percent"]).default("number"),
  series: z.array(ChartSeriesSchema).min(1),
  data: z.array(z.record(z.string(), z.union([z.string(), z.number()]))),
});

export const TableColumnSchema = z.object({
  key: z.string(),
  label: z.string(),
  format: z.enum(["text", "number", "currency", "percent"]).default("text"),
});

export const TableSpecSchema = z.object({
  columns: z.array(TableColumnSchema).min(1),
  rows: z.array(
    z.record(z.string(), z.union([z.string(), z.number(), z.null()])),
  ),
});

export const AnalyticsResponseSchema = z.object({
  status: z.enum(["ok", "out_of_scope"]),
  answer: z.string(),
  datasetsUsed: z.array(z.string()),
  queryPreview: z.string(),
  kpis: z.array(KpiCardSchema).max(4).default([]),
  chart: ChartSpecSchema.nullable().default(null),
  table: TableSpecSchema.nullable().default(null),
  suggestedFollowUps: z.array(z.string()).max(4).default([]),
});

export type AnalyticsResponse = z.infer<typeof AnalyticsResponseSchema>;

export const ChatRequestSchema = z.object({
  question: z
    .string()
    .trim()
    .min(2, "Please enter a question of at least 2 characters.")
    .max(500, "Question must be 500 characters or fewer."),
  threadId: z.string().trim().min(1).max(100).optional(),
});

export type ChatRequest = z.infer<typeof ChatRequestSchema>;

export interface ApiSuccess<T> {
  success: true;
  data: T;
  threadId?: string;
  durationMs?: number;
}

export interface ApiErrorBody {
  success: false;
  error: {
    code: string;
    message: string;
    details?: unknown;
  };
}

export type ApiResponse<T> = ApiSuccess<T> | ApiErrorBody;
