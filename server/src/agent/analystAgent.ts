import { ChatDeepSeek } from "@langchain/deepseek";
import { MemorySaver } from "@langchain/langgraph";
import { createAgent, toolStrategy } from "langchain";
import { env } from "../config/env.js";
import { AppError } from "../middleware/errorHandler.js";
import {
  AnalyticsResponseSchema,
  type AnalyticsResponse,
} from "../types/analytics.js";
import { ANALYST_SYSTEM_PROMPT } from "./prompts.js";
import { analyticsTools } from "./tools.js";

const FALLBACK_SUGGESTIONS = [
  "Show monthly onboarding applications by customer segment.",
  "Which branches have the highest rejection rate?",
  "Show the top five customers by transaction value.",
];

const checkpointer = new MemorySaver();
let cachedAgent: ReturnType<typeof createAgent> | null = null;

function getAgent() {
  if (!env.DEEPSEEK_API_KEY || env.DEEPSEEK_API_KEY.includes("PASTE_YOUR")) {
    throw new AppError(
      503,
      "MISSING_LLM_API_KEY",
      "DEEPSEEK_API_KEY is not configured. Please add your key to server/.env and restart the server.",
    );
  }

  if (!cachedAgent) {
    const model = new ChatDeepSeek({
      model: env.DEEPSEEK_MODEL,
      apiKey: env.DEEPSEEK_API_KEY,
      configuration: {
        baseURL: env.DEEPSEEK_BASE_URL,
      },
      temperature: 0,
      maxRetries: 2,
    });

    cachedAgent = createAgent({
      model,
      tools: analyticsTools,
      checkpointer,
      systemPrompt: ANALYST_SYSTEM_PROMPT,
      responseFormat: toolStrategy(AnalyticsResponseSchema),
    });
  }

  return cachedAgent;
}

function extractFallbackText(result: unknown): string | null {
  if (typeof result !== "object" || result === null || !("messages" in result)) {
    return null;
  }
  const messages = (result as { messages?: unknown }).messages;
  if (!Array.isArray(messages) || messages.length === 0) return null;

  for (let i = messages.length - 1; i >= 0; i--) {
    const msg = messages[i] as { content?: unknown; _getType?: () => string; role?: string };
    const role = typeof msg._getType === "function" ? msg._getType() : msg.role;
    if (role !== "ai" && role !== "assistant") continue;
    if (typeof msg.content === "string" && msg.content.trim().length > 0) {
      return msg.content.trim();
    }
  }
  return null;
}

export async function runAnalystAgent(input: {
  question: string;
  threadId: string;
}): Promise<AnalyticsResponse> {
  const agent = getAgent();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), env.AGENT_TIMEOUT_MS);

  try {
    const result = await agent.invoke(
      {
        messages: [{ role: "user", content: input.question }],
      },
      {
        configurable: { thread_id: input.threadId },
        signal: controller.signal,
      },
    );

    const structured = (result as { structuredResponse?: unknown }).structuredResponse;
    const parsed = AnalyticsResponseSchema.safeParse(structured);
    if (parsed.success) {
      return parsed.data;
    }

    // Fallback when model refuses prompt injections/out-of-scope prompts in plain text instead of tool call
    const fallbackText = extractFallbackText(result);
    if (fallbackText) {
      return {
        status: "out_of_scope",
        answer: fallbackText,
        datasetsUsed: [],
        queryPreview: "None (response returned without executing database queries).",
        kpis: [],
        chart: null,
        table: null,
        suggestedFollowUps: FALLBACK_SUGGESTIONS,
      };
    }

    console.error("Agent structuredResponse failed Zod check:", parsed.error.flatten());
    throw new AppError(
      502,
      "AGENT_INVALID_OUTPUT",
      "The AI analyst returned an unexpected response format. Please rephrase your question and try again.",
    );
  } catch (err: unknown) {
    if (err instanceof AppError) throw err;
    if (err instanceof Error && err.name === "AbortError") {
      throw new AppError(
        504,
        "AGENT_TIMEOUT",
        "The AI analyst took too long to respond. Please try a simpler question.",
      );
    }
    const msg = err instanceof Error ? err.message : String(err);
    console.error("[Agent Error]", msg);
    throw new AppError(
      502,
      "AGENT_PROVIDER_ERROR",
      "Unable to reach the AI analyst service right now. Please verify your DeepSeek API key and try again.",
    );
  } finally {
    clearTimeout(timer);
  }
}

export function clearThreadNote(_threadId: string): void {
  // MemorySaver threads are keyed by thread_id; frontend starts a fresh UUID on "New Chat".
}
