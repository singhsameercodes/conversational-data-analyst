import express from "express";
import cors from "cors";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import { env } from "./config/env.js";
import { errorHandler, AppError } from "./middleware/errorHandler.js";
import { healthRouter } from "./routes/health.routes.js";
import { chatRouter } from "./routes/chat.routes.js";

export function createApp() {
  const app = express();

  app.use(helmet());
  app.use(
    cors({
      origin: env.CLIENT_ORIGIN,
      methods: ["GET", "POST", "OPTIONS"],
      credentials: true,
    }),
  );
  app.use(express.json({ limit: "16kb" }));

  const chatLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: 30,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
      success: false,
      error: {
        code: "RATE_LIMIT_EXCEEDED",
        message: "Too many requests. Please wait a minute before trying again.",
      },
    },
  });

  app.use("/api/chat", chatLimiter);
  app.use("/api/health", healthRouter);
  app.use("/api", chatRouter);

  app.use((_req, _res, next) => {
    next(new AppError(404, "NOT_FOUND", "The requested endpoint was not found."));
  });

  app.use(errorHandler);

  return app;
}
