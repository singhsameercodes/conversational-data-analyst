export interface KpiCard {
  label: string;
  value: string;
  hint?: string;
}

export interface ChartSeries {
  key: string;
  label: string;
  color?: string;
}

export interface ChartSpec {
  type: "bar" | "line";
  title: string;
  xKey: string;
  yFormat: "number" | "currency" | "percent";
  series: ChartSeries[];
  data: Array<Record<string, string | number>>;
}

export interface TableColumn {
  key: string;
  label: string;
  format: "text" | "number" | "currency" | "percent";
}

export interface TableSpec {
  columns: TableColumn[];
  rows: Array<Record<string, string | number | null>>;
}

export interface AnalyticsResponse {
  status: "ok" | "out_of_scope";
  answer: string;
  datasetsUsed: string[];
  queryPreview: string;
  kpis: KpiCard[];
  chart: ChartSpec | null;
  table: TableSpec | null;
  suggestedFollowUps: string[];
}

export interface HealthData {
  status: string;
  database: string;
  counts: {
    branches: number;
    customers: number;
    onboardingApplications: number;
    transactions: number;
  };
}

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
  };
}

export type ChatMessage =
  | { id: string; role: "user"; content: string; timestamp: string }
  | {
      id: string;
      role: "assistant";
      timestamp: string;
      durationMs?: number;
      response?: AnalyticsResponse;
      errorMessage?: string;
    };
