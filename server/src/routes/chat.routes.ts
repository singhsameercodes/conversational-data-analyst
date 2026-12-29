import crypto from "node:crypto";
import { Router } from "express";
import { runAnalystAgent } from "../agent/analystAgent.js";
import { ChatRequestSchema } from "../types/analytics.js";
import { detectUnsafeSqlAttempt } from "../utils/security.js";

export const SAMPLE_QUESTIONS: string[] = [
  "Show monthly onboarding applications by customer segment.",
  "Which branches have the highest rejection rate?",
  "Compare retail and SME onboarding volumes.",
  "Show the top five customers by transaction value.",
  "Break down rejection reasons across branches.",
  "Which payment channel has the highest transaction value?",
];

export const chatRouter = Router();

chatRouter.get("/examples", (_req, res) => {
  res.json({ success: true, data: SAMPLE_QUESTIONS });
});

chatRouter.post("/chat", async (req, res, next) => {
  const start = Date.now();
  try {
    const parsed = ChatRequestSchema.parse(req.body);
    const threadId = parsed.threadId ?? crypto.randomUUID();

    if (detectUnsafeSqlAttempt(parsed.question)) {
      res.status(200).json({
        success: true,
        threadId,
        durationMs: Date.now() - start,
        data: {
          status: "out_of_scope",
          answer:
            "I cannot execute destructive SQL or modify database data. I operate strictly in read-only analytics mode using parameterized Drizzle ORM queries.",
          datasetsUsed: [],
          queryPreview: "Blocked by read-only safety policy before execution.",
          kpis: [],
          chart: null,
          table: null,
          suggestedFollowUps: SAMPLE_QUESTIONS.slice(0, 3),
        },
      });
      return;
    }

    const answer = await runAnalystAgent({
      question: parsed.question,
      threadId,
    });

    res.json({
      success: true,
      threadId,
      durationMs: Date.now() - start,
      data: answer,
    });
  } catch (err) {
    next(err);
  }
});
