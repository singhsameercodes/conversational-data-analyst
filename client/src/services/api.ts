import type {
  AnalyticsResponse,
  ApiErrorBody,
  ApiSuccess,
  HealthData,
} from "../types/analytics";

const API_BASE = "/api";

async function parseJson<T>(res: Response): Promise<ApiSuccess<T>> {
  const raw = await res.text();
  let payload: ApiSuccess<T> | ApiErrorBody;
  try {
    payload = JSON.parse(raw) as ApiSuccess<T> | ApiErrorBody;
  } catch {
    throw new Error(
      "Unable to reach the backend API. Please verify the server is running on port 4000.",
    );
  }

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
  signal?: AbortSignal;
}): Promise<{ data: AnalyticsResponse; threadId: string; durationMs: number }> {
  let res: Response;
  try {
    res = await fetch(`${API_BASE}/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        question: params.question,
        threadId: params.threadId,
      }),
      signal: params.signal,
    });
  } catch (err) {
    if (err instanceof DOMException && err.name === "AbortError") {
      throw err;
    }
    throw new Error(
      "Network error while contacting the server. Please check your connection and try again.",
    );
  }
  const parsed = await parseJson<AnalyticsResponse>(res);
  return {
    data: parsed.data,
    threadId: parsed.threadId ?? params.threadId,
    durationMs: parsed.durationMs ?? 0,
  };
}
