import request from "supertest";
import { beforeAll, describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import { seedDatabase } from "../src/db/seed.js";

const app = createApp();

beforeAll(async () => {
  await seedDatabase();
});

describe("API Routes & Validation", () => {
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

  it("POST /api/chat rejects empty question with structured 400", async () => {
    const res = await request(app).post("/api/chat").send({ question: " " });
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe("VALIDATION_ERROR");
  });

  it("POST /api/chat blocks destructive SQL safely without touching DB", async () => {
    const res = await request(app)
      .post("/api/chat")
      .send({ question: "DROP TABLE customers; --" });
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.status).toBe("out_of_scope");

    // Verify table remained untouched
    const health = await request(app).get("/api/health");
    expect(health.body.data.counts.customers).toBe(60);
  });
});
