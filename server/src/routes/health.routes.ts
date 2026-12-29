import { Router } from "express";
import { count } from "drizzle-orm";
import { db } from "../db/index.js";
import {
  branches,
  customers,
  onboardingApplications,
  transactions,
} from "../db/schema.js";

export const healthRouter = Router();

healthRouter.get("/", async (_req, res, next) => {
  try {
    const [
      [branchCount],
      [customerCount],
      [applicationCount],
      [transactionCount],
    ] = await Promise.all([
      db.select({ value: count() }).from(branches),
      db.select({ value: count() }).from(customers),
      db.select({ value: count() }).from(onboardingApplications),
      db.select({ value: count() }).from(transactions),
    ]);

    res.json({
      success: true,
      data: {
        status: "healthy",
        database: "sqlite (libsql + drizzle-orm)",
        counts: {
          branches: branchCount?.value ?? 0,
          customers: customerCount?.value ?? 0,
          onboardingApplications: applicationCount?.value ?? 0,
          transactions: transactionCount?.value ?? 0,
        },
      },
    });
  } catch (error) {
    next(error);
  }
});
