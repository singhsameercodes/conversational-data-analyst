import type {
  AnalyticsResponse,
  ApiErrorBody,
  ApiSuccess,
  HealthData,
} from "../types/analytics";

const API_BASE = "/api";

async function parseJson<T>(res: Response): Promise<ApiSuccess<T>> {
  const payload = (await res.json()) as ApiSuccess<T> | ApiErrorBody;
  if (!res.ok || !payload.success) {
    const errMsg = !payload.success ? payload.error.message : "Request failed.";
    throw new Error(errMsg);
  }
  return payload;
}

export async function fetchHealth(): Promise<HealthData> {
  const res = await fetch(`${API_BASE}/health`);
  const parsed = await parseJson<HealthData>(res);
  return parsed.data;
}

export async function fetchExamples(): Promise<string[]> {
  const res = await fetch(`${API_BASE}/examples`);
  const parsed = await parseJson<string[]>(res);
  return parsed.data;
}

export async function askAnalyst(params: {
  question: string;
  threadId: string;
}): Promise<{ data: AnalyticsResponse; threadId: string; durationMs: number }> {
  const res = await fetch(`${API_BASE}/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(params),
  });
  const parsed = await parseJson<AnalyticsResponse>(res);
  return {
    data: parsed.data,
    threadId: parsed.threadId ?? params.threadId,
    durationMs: parsed.durationMs ?? 0,
  };
}
