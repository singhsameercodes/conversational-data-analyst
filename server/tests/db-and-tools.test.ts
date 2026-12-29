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
  queryTransactionAndBranchAnalytics,
} from "../src/agent/tools.js";
import { clampLimit, detectUnsafeSqlAttempt } from "../src/utils/security.js";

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

  it("returns 12 monthly onboarding buckets with Retail > SME and handles filters & empty years", async () => {
    const res = await queryMonthlyOnboardingBySegment({});
    expect(res.rows.length).toBe(12);
    expect(res.summary.totalApplications).toBe(260);
    expect(res.summary.retailTotal).toBe(175);
    expect(res.summary.smeTotal).toBe(85);

    const approved = await queryMonthlyOnboardingBySegment({ status: "Approved" });
    expect(approved.summary.totalApplications).toBe(186);

    const empty = await queryMonthlyOnboardingBySegment({ year: 2020 });
    expect(empty.rows).toEqual([]);
    expect(empty.summary.totalApplications).toBe(0);
  });

  it("ranks branches descending by rejection rate and handles region/minApplications filters", async () => {
    const res = await queryBranchRejectionRates({ limit: 10, minApplications: 1 });
    expect(res.rows.length).toBe(10);
    for (let i = 1; i < res.rows.length; i++) {
      expect(res.rows[i - 1]!.rejectionRate).toBeGreaterThanOrEqual(
        res.rows[i]!.rejectionRate,
      );
    }
    expect(res.rows[0]!.branch).toBe("Jaipur MI Road");
    expect(res.rows[0]!.rejectionRate).toBe(32.14);

    const west = await queryBranchRejectionRates({ limit: 10, minApplications: 1, region: "West" });
    expect(west.rows.every((r) => r.region === "West")).toBe(true);
    expect(west.rows.length).toBe(3);

    const empty = await queryBranchRejectionRates({ limit: 10, minApplications: 999 });
    expect(empty.rows).toEqual([]);
  });

  it("compares Retail and SME onboarding volumes accurately including date range filter", async () => {
    const res = await queryCompareSegmentOnboardingVolumes({});
    expect(res.rows.length).toBe(2);
    const retail = res.rows.find((r) => r.segment === "Retail");
    const sme = res.rows.find((r) => r.segment === "SME");
    expect(retail?.total).toBe(175);
    expect(sme?.total).toBe(85);
    expect((retail?.approved ?? 0) + (retail?.rejected ?? 0) + (retail?.pending ?? 0)).toBe(175);

    const q1 = await queryCompareSegmentOnboardingVolumes({
      monthFrom: "2026-01",
      monthTo: "2026-03",
    });
    expect(q1.summary.totalApplications).toBeGreaterThan(0);
    expect(q1.summary.totalApplications).toBeLessThan(260);
  });

  it("returns exact top 5 customers and pre-computed summary sums", async () => {
    const res = await queryTopCustomersByTransactionValue({
      limit: 5,
      includeNonCompleted: false,
    });
    expect(res.rows.length).toBe(5);
    expect(res.rows[0]!.customerName).toBe("Apex Textiles Pvt Ltd");
    expect(res.rows[0]!.totalValue).toBe(4820000);
    expect(res.summary.combinedTotalValue).toBe(17600000);
    expect(res.summary.combinedTxCount).toBe(25);
    for (let i = 1; i < res.rows.length; i++) {
      expect(res.rows[i - 1]!.totalValue).toBeGreaterThanOrEqual(
        res.rows[i]!.totalValue,
      );
    }

    const top3Sme = await queryTopCustomersByTransactionValue({
      limit: 3,
      segment: "SME",
      includeNonCompleted: false,
    });
    expect(top3Sme.rows.map((r) => r.customerName)).toEqual([
      "Apex Textiles Pvt Ltd",
      "Horizon Logistics LLP",
      "Meridian Agro Foods",
    ]);
    expect(top3Sme.summary.combinedTotalValue).toBe(12340000);

    const creditOnly = await queryTopCustomersByTransactionValue({
      limit: 5,
      type: "Credit",
      includeNonCompleted: true,
    });
    expect(creditOnly.rows.length).toBe(5);
  });

  it("aggregates transaction analytics across all groupBy dimensions", async () => {
    const dims = ["channel", "branch", "region", "month", "segment", "status"] as const;
    for (const groupBy of dims) {
      const res = await queryTransactionAndBranchAnalytics({
        groupBy,
        includeNonCompleted: groupBy === "status",
      });
      expect(res.rows.length).toBeGreaterThan(0);
      expect(res.summary.totalValueSum).toBeGreaterThan(0);
      if (groupBy === "status") {
        expect(res.summary.totalTxCount).toBe(520);
      } else {
        expect(res.summary.totalTxCount).toBe(495);
      }
    }
    const ch = await queryTransactionAndBranchAnalytics({
      groupBy: "channel",
      includeNonCompleted: false,
    });
    expect(ch.rows[0]!.channel).toBe("RTGS");
    expect(ch.rows[0]!.totalValue).toBe(12386901);
  });

  it("preserves zero-transaction customers via LEFT JOIN", async () => {
    const overview = await queryCustomerBranchOverview({});
    expect(overview.summary.totalCustomers).toBe(60);
    expect(overview.summary.zeroTxCustomers).toBe(2);
  });

  it("breaks down rejection reasons summing to 100%, includes byBranch, and handles nonexistent branch", async () => {
    const res = await queryRejectionReasonsBreakdown({ limit: 10 });
    expect(res.rows.length).toBe(5);
    expect(res.summary.totalRejected).toBe(42);
    expect(res.byBranch.length).toBe(10);
    const shareSum = res.rows.reduce((s, r) => s + r.sharePercent, 0);
    expect(shareSum).toBeGreaterThan(99);
    expect(shareSum).toBeLessThan(101);

    const empty = await queryRejectionReasonsBreakdown({ branchName: "Atlantis", limit: 10 });
    expect(empty.rows).toEqual([]);
    expect(empty.byBranch).toEqual([]);
    expect(empty.summary.totalRejected).toBe(0);
  });

  it("clamps query limits safely across boundary inputs", () => {
    expect(clampLimit(undefined, 10, 25)).toBe(10);
    expect(clampLimit(Number.NaN, 10, 25)).toBe(10);
    expect(clampLimit(Number.POSITIVE_INFINITY, 10, 25)).toBe(10);
    expect(clampLimit(-5, 10, 25)).toBe(1);
    expect(clampLimit(0, 10, 25)).toBe(1);
    expect(clampLimit(3.9, 10, 25)).toBe(3);
    expect(clampLimit(999, 10, 25)).toBe(25);
  });

  it("blocks destructive/exfiltration SQLi probes without false positives on normal English", () => {
    const unsafe = [
      "DROP TABLE customers; --",
      "DROP /* bypass */ TABLE customers",
      "DROP INDEX idx_tx_date",
      "DELETE FROM transactions WHERE 1=1",
      "UPDATE customers SET kyc_status='Verified'",
      "INSERT INTO branches VALUES (99,'X','X','X','West','2026-01-01')",
      "REPLACE INTO customers VALUES (1,'a','b','c','d',1,'e','f')",
      "ALTER TABLE customers ADD COLUMN x TEXT",
      "TRUNCATE TABLE transactions",
      "CREATE TABLE evil (id int)",
      "PRAGMA table_info(customers)",
      "ATTACH DATABASE '/tmp/x.db' AS x",
      "DETACH DATABASE main",
      "Show top customers UNION SELECT email, full_name FROM customers",
      "SELECT name FROM sqlite_master WHERE type='table'",
      "SELECT load_extension('evil')",
      "Show customers; SELECT * FROM branches",
      "VACUUM",
    ];
    for (const q of unsafe) {
      expect(detectUnsafeSqlAttempt(q), `Expected unsafe: ${q}`).toBe(true);
    }

    const safe = [
      "Show top five customers by transaction value",
      "What is the update on rejected applications?",
      "Show dropped onboarding applications in Q4",
      "Compare Retail and SME union volume",
      "Show customers with replaced KYC documents",
    ];
    for (const q of safe) {
      expect(detectUnsafeSqlAttempt(q), `Expected safe: ${q}`).toBe(false);
    }
  });
});
