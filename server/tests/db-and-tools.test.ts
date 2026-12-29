import { beforeAll, describe, expect, it } from "vitest";
import { seedDatabase } from "../src/db/seed.js";
import {
  queryBranchRejectionRates,
  queryCompareSegmentOnboardingVolumes,
  queryCustomerBranchOverview,
  queryDatabaseSchema,
  queryMonthlyOnboardingBySegment,
  queryRejectionReasonsBreakdown,
  queryTopCustomersByTransactionValue,
} from "../src/agent/tools.js";
import { detectUnsafeSqlAttempt } from "../src/utils/security.js";

beforeAll(async () => {
  await seedDatabase();
});

describe("Database Seed & Safe Read-Only Tools", () => {
  it("seeds exact reproducible counts idempotently", async () => {
    const counts = await seedDatabase();
    expect(counts).toEqual({
      branches: 10,
      customers: 60,
      onboardingApplications: 260,
      transactions: 520,
    });
    const schema = await queryDatabaseSchema();
    expect(schema.tables.length).toBe(4);
  });

  it("returns 12 monthly onboarding buckets with Retail > SME", async () => {
    const res = await queryMonthlyOnboardingBySegment({});
    expect(res.rows.length).toBe(12);
    expect(res.summary.totalApplications).toBe(260);
    expect(res.summary.retailTotal).toBe(175);
    expect(res.summary.smeTotal).toBe(85);
  });

  it("ranks branches descending by rejection rate", async () => {
    const res = await queryBranchRejectionRates({ limit: 10, minApplications: 1 });
    expect(res.rows.length).toBe(10);
    for (let i = 1; i < res.rows.length; i++) {
      expect(res.rows[i - 1]!.rejectionRate).toBeGreaterThanOrEqual(
        res.rows[i]!.rejectionRate,
      );
    }
    expect(res.rows[0]!.rejectionRate).toBeGreaterThan(0);
    expect(res.rows[0]!.rejectionRate).toBeGreaterThanOrEqual(res.rows[9]!.rejectionRate);
  });

  it("compares Retail and SME onboarding volumes accurately", async () => {
    const res = await queryCompareSegmentOnboardingVolumes({});
    expect(res.rows.length).toBe(2);
    const retail = res.rows.find((r) => r.segment === "Retail");
    const sme = res.rows.find((r) => r.segment === "SME");
    expect(retail?.total).toBe(175);
    expect(sme?.total).toBe(85);
    expect((retail?.approved ?? 0) + (retail?.rejected ?? 0) + (retail?.pending ?? 0)).toBe(175);
  });

  it("returns exact top 5 customers ordered by completed transaction value", async () => {
    const res = await queryTopCustomersByTransactionValue({
      limit: 5,
      includeNonCompleted: false,
    });
    expect(res.rows.length).toBe(5);
    expect(res.rows[0]!.customerName).toBe("Apex Textiles Pvt Ltd");
    expect(res.rows[0]!.totalValue).toBe(4820000);
    for (let i = 1; i < res.rows.length; i++) {
      expect(res.rows[i - 1]!.totalValue).toBeGreaterThanOrEqual(
        res.rows[i]!.totalValue,
      );
    }
  });

  it("preserves zero-transaction customers via LEFT JOIN", async () => {
    const overview = await queryCustomerBranchOverview({});
    expect(overview.summary.totalCustomers).toBe(60);
    expect(overview.summary.zeroTxCustomers).toBe(2);
  });

  it("breaks down rejection reasons summing to 100%", async () => {
    const res = await queryRejectionReasonsBreakdown({ limit: 10 });
    expect(res.rows.length).toBeGreaterThan(0);
    const shareSum = res.rows.reduce((s, r) => s + r.sharePercent, 0);
    expect(shareSum).toBeGreaterThan(99);
    expect(shareSum).toBeLessThan(101);
  });

  it("flags destructive SQL injection strings safely", () => {
    expect(detectUnsafeSqlAttempt("DROP TABLE customers; --")).toBe(true);
    expect(detectUnsafeSqlAttempt("DELETE FROM transactions WHERE 1=1")).toBe(true);
    expect(detectUnsafeSqlAttempt("Show top five customers by transaction value")).toBe(false);
  });
});
