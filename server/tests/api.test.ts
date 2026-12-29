import request from "supertest";
import { beforeAll, describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import { seedDatabase } from "../src/db/seed.js";

const app = createApp();

beforeAll(async () => {
  await seedDatabase();
});

describe("API Routes, Validation & Security", () => {
  it("GET /api/health returns healthy status and row counts", async () => {
    const res = await request(app).get("/api/health");
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.counts).toEqual({
      branches: 10,
      customers: 60,
      onboardingApplications: 260,
      transactions: 520,
    });
  });

  it("GET /api/examples returns sample questions", async () => {
    const res = await request(app).get("/api/examples");
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.length).toBeGreaterThanOrEqual(4);
  });

  it("returns structured 404 for unknown routes and unsupported methods", async () => {
    const r1 = await request(app).get("/api/does-not-exist");
    expect(r1.status).toBe(404);
    expect(r1.body.success).toBe(false);
    expect(r1.body.error.code).toBe("NOT_FOUND");

    const r2 = await request(app).delete("/api/health");
    expect(r2.status).toBe(404);
    expect(r2.body.error.code).toBe("NOT_FOUND");
  });

  it("POST /api/chat returns 400 INVALID_JSON on malformed JSON", async () => {
    const res = await request(app)
      .post("/api/chat")
      .set("Content-Type", "application/json")
      .send("{bad json");
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe("INVALID_JSON");
  });

  it("POST /api/chat returns 413 PAYLOAD_TOO_LARGE on oversized body (>16KB)", async () => {
    const res = await request(app)
      .post("/api/chat")
      .send({ question: "a".repeat(20000) });
    expect(res.status).toBe(413);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe("PAYLOAD_TOO_LARGE");
  });

  it("POST /api/chat validates question and threadId boundaries with 400 VALIDATION_ERROR", async () => {
    const invalidPayloads = [
      {},
      { question: "" },
      { question: "   " },
      { question: "a" },
      { question: 12345 },
      { question: "a".repeat(501) },
      { question: "valid question", threadId: "" },
      { question: "valid question", threadId: "x".repeat(101) },
    ];
    for (const payload of invalidPayloads) {
      const res = await request(app).post("/api/chat").send(payload);
      expect(res.status, JSON.stringify(payload)).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe("VALIDATION_ERROR");
    }
  });

  it("POST /api/chat blocks destructive and exfiltration SQL variants without touching DB", async () => {
    const probes = [
      "DROP TABLE customers; --",
      "DROP /* bypass */ TABLE customers",
      "DELETE FROM transactions WHERE 1=1",
      "SELECT name FROM sqlite_master WHERE type='table'",
      "Show top customers UNION SELECT email, full_name FROM customers",
      "TRUNCATE TABLE transactions",
    ];
    for (const question of probes) {
      const res = await request(app).post("/api/chat").send({ question });
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.status).toBe("out_of_scope");
    }

    const health = await request(app).get("/api/health");
    expect(health.body.data.counts.customers).toBe(60);
    expect(health.body.data.counts.transactions).toBe(520);
  });
});
