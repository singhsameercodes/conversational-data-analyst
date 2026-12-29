import { tool } from "langchain";
import { and, count, eq, gte, lte, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "../db/index.js";
import {
  branches,
  customers,
  onboardingApplications,
  transactions,
} from "../db/schema.js";
import { clampLimit } from "../utils/security.js";
import {
  BranchRejectionArgsSchema,
  CustomerBranchOverviewArgsSchema,
  MonthlyOnboardingArgsSchema,
  RejectionReasonsArgsSchema,
  SegmentVolumeArgsSchema,
  TopCustomersArgsSchema,
  TransactionAnalyticsArgsSchema,
} from "./schemas.js";

/** Pure Drizzle query functions (exported for direct Vitest unit tests). */

export async function queryDatabaseSchema() {
  const [b, c, a, t] = await Promise.all([
    db.select({ count: count() }).from(branches),
    db.select({ count: count() }).from(customers),
    db.select({ count: count() }).from(onboardingApplications),
    db.select({ count: count() }).from(transactions),
  ]);

  return {
    datasetsUsed: ["branches", "customers", "onboarding_applications", "transactions"],
    queryPreview: "drizzle.select(count()).from(branches | customers | onboarding_applications | transactions)",
    tables: [
      {
        name: "branches",
        rowCount: Number(b[0]?.count ?? 0),
        columns: ["id", "code", "name", "city", "region", "opened_at"],
      },
      {
        name: "customers",
        rowCount: Number(c[0]?.count ?? 0),
        columns: ["id", "customer_code", "full_name", "email", "segment (Retail|SME)", "branch_id", "kyc_status", "created_at"],
      },
      {
        name: "onboarding_applications",
        rowCount: Number(a[0]?.count ?? 0),
        columns: ["id", "application_code", "customer_id", "branch_id", "segment (Retail|SME)", "status (Approved|Rejected|Pending)", "rejection_reason", "applied_at", "reviewed_at"],
      },
      {
        name: "transactions",
        rowCount: Number(t[0]?.count ?? 0),
        columns: ["id", "tx_ref", "customer_id", "branch_id", "amount", "type (Credit|Debit)", "channel (UPI|NEFT|RTGS|Card|Branch)", "status (Completed|Failed|Reversed)", "tx_date"],
      },
    ],
  };
}

export async function queryMonthlyOnboardingBySegment(
  args: z.infer<typeof MonthlyOnboardingArgsSchema>,
) {
  const conditions = [];
  if (args.status) conditions.push(eq(onboardingApplications.status, args.status));
  if (args.year) {
    conditions.push(gte(onboardingApplications.appliedAt, `${args.year}-01-01`));
    conditions.push(lte(onboardingApplications.appliedAt, `${args.year}-12-31`));
  }

  const rows = await db
    .select({
      appliedAt: onboardingApplications.appliedAt,
      segment: onboardingApplications.segment,
      status: onboardingApplications.status,
    })
    .from(onboardingApplications)
    .where(conditions.length > 0 ? and(...conditions) : undefined);

  const byMonth = new Map<string, { month: string; Retail: number; SME: number; total: number }>();
  for (const row of rows) {
    const month = row.appliedAt.slice(0, 7);
    const entry = byMonth.get(month) ?? { month, Retail: 0, SME: 0, total: 0 };
    if (row.segment === "Retail") entry.Retail += 1;
    else entry.SME += 1;
    entry.total += 1;
    byMonth.set(month, entry);
  }

  const seriesRows = Array.from(byMonth.values()).sort((a, b) =>
    a.month.localeCompare(b.month),
  );

  return {
    datasetsUsed: ["onboarding_applications"],
    queryPreview: `drizzle.select(appliedAt, segment, status).from(onboarding_applications)${args.status ? `.where(status='${args.status}')` : ""} -> grouped by YYYY-MM`,
    rows: seriesRows,
    summary: {
      totalApplications: rows.length,
      retailTotal: seriesRows.reduce((s, r) => s + r.Retail, 0),
      smeTotal: seriesRows.reduce((s, r) => s + r.SME, 0),
    },
  };
}

export async function queryBranchRejectionRates(
  args: z.infer<typeof BranchRejectionArgsSchema>,
) {
  const limit = clampLimit(args.limit, 10, 25);
  const rows = await db
    .select({
      branchId: branches.id,
      branchName: branches.name,
      city: branches.city,
      region: branches.region,
      status: onboardingApplications.status,
    })
    .from(onboardingApplications)
    .innerJoin(branches, eq(onboardingApplications.branchId, branches.id))
    .where(args.region ? eq(branches.region, args.region) : undefined);

  const stats = new Map<
    number,
    { branch: string; city: string; region: string; total: number; approved: number; rejected: number; pending: number }
  >();

  for (const r of rows) {
    const entry = stats.get(r.branchId) ?? {
      branch: r.branchName,
      city: r.city,
      region: r.region,
      total: 0,
      approved: 0,
      rejected: 0,
      pending: 0,
    };
    entry.total += 1;
    if (r.status === "Approved") entry.approved += 1;
    else if (r.status === "Rejected") entry.rejected += 1;
    else entry.pending += 1;
    stats.set(r.branchId, entry);
  }

  const ranked = Array.from(stats.values())
    .filter((b) => b.total >= args.minApplications)
    .map((b) => ({
      ...b,
      rejectionRate: Number(((b.rejected / b.total) * 100).toFixed(2)),
      approvalRate: Number(((b.approved / b.total) * 100).toFixed(2)),
    }))
    .sort((a, b) => b.rejectionRate - a.rejectionRate || b.rejected - a.rejected)
    .slice(0, limit);

  return {
    datasetsUsed: ["branches", "onboarding_applications"],
    queryPreview: `drizzle.select().from(onboarding_applications).innerJoin(branches)${args.region ? `.where(region='${args.region}')` : ""} -> orderBy(rejectionRate DESC).limit(${limit})`,
    rows: ranked,
  };
}

export async function queryCompareSegmentOnboardingVolumes(
  args: z.infer<typeof SegmentVolumeArgsSchema>,
) {
  const conditions = [];
  if (args.region) conditions.push(eq(branches.region, args.region));
  if (args.monthFrom) conditions.push(gte(onboardingApplications.appliedAt, `${args.monthFrom}-01`));
  if (args.monthTo) conditions.push(lte(onboardingApplications.appliedAt, `${args.monthTo}-31`));

  const rows = await db
    .select({
      segment: onboardingApplications.segment,
      status: onboardingApplications.status,
    })
    .from(onboardingApplications)
    .innerJoin(branches, eq(onboardingApplications.branchId, branches.id))
    .where(conditions.length > 0 ? and(...conditions) : undefined);

  const map = new Map<
    string,
    { segment: string; total: number; approved: number; rejected: number; pending: number }
  >([
    ["Retail", { segment: "Retail", total: 0, approved: 0, rejected: 0, pending: 0 }],
    ["SME", { segment: "SME", total: 0, approved: 0, rejected: 0, pending: 0 }],
  ]);

  for (const r of rows) {
    const entry = map.get(r.segment);
    if (!entry) continue;
    entry.total += 1;
    if (r.status === "Approved") entry.approved += 1;
    else if (r.status === "Rejected") entry.rejected += 1;
    else entry.pending += 1;
  }

  const result = Array.from(map.values()).map((s) => ({
    ...s,
    approvalRate: s.total > 0 ? Number(((s.approved / s.total) * 100).toFixed(2)) : 0,
    rejectionRate: s.total > 0 ? Number(((s.rejected / s.total) * 100).toFixed(2)) : 0,
  }));

  return {
    datasetsUsed: ["onboarding_applications", "branches"],
    queryPreview: `drizzle.select(segment, status).from(onboarding_applications).innerJoin(branches) -> grouped by segment`,
    rows: result,
    summary: { totalApplications: rows.length },
  };
}

export async function queryRejectionReasonsBreakdown(
  args: z.infer<typeof RejectionReasonsArgsSchema>,
) {
  const limit = clampLimit(args.limit, 10, 20);
  const conditions = [eq(onboardingApplications.status, "Rejected")];
  if (args.segment) conditions.push(eq(onboardingApplications.segment, args.segment));

  const rows = await db
    .select({
      reason: onboardingApplications.rejectionReason,
      branchName: branches.name,
    })
    .from(onboardingApplications)
    .innerJoin(branches, eq(onboardingApplications.branchId, branches.id))
    .where(and(...conditions));

  const filtered = args.branchName
    ? rows.filter((r) =>
        r.branchName.toLowerCase().includes(args.branchName!.toLowerCase()),
      )
    : rows;

  const counts = new Map<string, number>();
  for (const r of filtered) {
    const key = r.reason ?? "Unspecified";
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }

  const total = filtered.length;
  const result = Array.from(counts.entries())
    .map(([reason, countValue]) => ({
      reason,
      count: countValue,
      sharePercent: total > 0 ? Number(((countValue / total) * 100).toFixed(2)) : 0,
    }))
    .sort((a, b) => b.count - a.count)
    .slice(0, limit);

  const branchMap = new Map<string, { branch: string; totalRejected: number; reasons: Record<string, number> }>();
  for (const r of filtered) {
    const key = r.reason ?? "Unspecified";
    const entry = branchMap.get(r.branchName) ?? { branch: r.branchName, totalRejected: 0, reasons: {} };
    entry.totalRejected += 1;
    entry.reasons[key] = (entry.reasons[key] ?? 0) + 1;
    branchMap.set(r.branchName, entry);
  }

  return {
    datasetsUsed: ["onboarding_applications", "branches"],
    queryPreview: `drizzle.select(rejectionReason, branchName).from(onboarding_applications).innerJoin(branches).where(status='Rejected') -> grouped by reason & branch`,
    rows: result,
    byBranch: Array.from(branchMap.values()).sort((a, b) => b.totalRejected - a.totalRejected),
    summary: { totalRejected: total },
  };
}

export async function queryTopCustomersByTransactionValue(
  args: z.infer<typeof TopCustomersArgsSchema>,
) {
  const limit = clampLimit(args.limit, 5, 25);
  const conditions = [];
  if (!args.includeNonCompleted) conditions.push(eq(transactions.status, "Completed"));
  if (args.segment) conditions.push(eq(customers.segment, args.segment));
  if (args.type) conditions.push(eq(transactions.type, args.type));

  const rows = await db
    .select({
      customerId: customers.id,
      customerName: customers.fullName,
      segment: customers.segment,
      branchName: branches.name,
      totalValue: sql<number>`ROUND(SUM(${transactions.amount}), 2)`,
      txCount: sql<number>`COUNT(${transactions.id})`,
      avgTxValue: sql<number>`ROUND(AVG(${transactions.amount}), 2)`,
    })
    .from(transactions)
    .innerJoin(customers, eq(transactions.customerId, customers.id))
    .innerJoin(branches, eq(customers.branchId, branches.id))
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    .groupBy(customers.id, customers.fullName, customers.segment, branches.name)
    .orderBy(sql`SUM(${transactions.amount}) DESC`)
    .limit(limit);

  const mappedRows = rows.map((r, i) => ({
    rank: i + 1,
    customerName: r.customerName,
    segment: r.segment,
    branch: r.branchName,
    totalValue: Number(r.totalValue),
    txCount: Number(r.txCount),
    avgTxValue: Number(r.avgTxValue),
  }));

  const combinedTotalValue = Number(
    mappedRows.reduce((s, r) => s + r.totalValue, 0).toFixed(2),
  );
  const combinedTxCount = mappedRows.reduce((s, r) => s + r.txCount, 0);

  return {
    datasetsUsed: ["customers", "transactions", "branches"],
    queryPreview: `drizzle.select(customer, SUM(amount), COUNT(*)).from(transactions).innerJoin(customers).innerJoin(branches)${args.includeNonCompleted ? "" : ".where(status='Completed')"}.orderBy(SUM(amount) DESC).limit(${limit})`,
    rows: mappedRows,
    summary: {
      customerCount: mappedRows.length,
      combinedTotalValue,
      combinedTxCount,
    },
  };
}

export async function queryTransactionAndBranchAnalytics(
  args: z.infer<typeof TransactionAnalyticsArgsSchema>,
) {
  const conditions = [];
  if (!args.includeNonCompleted && args.groupBy !== "status") {
    conditions.push(eq(transactions.status, "Completed"));
  }
  if (args.type) conditions.push(eq(transactions.type, args.type));

  const rawRows = await db
    .select({
      amount: transactions.amount,
      channel: transactions.channel,
      status: transactions.status,
      txDate: transactions.txDate,
      branchName: branches.name,
      region: branches.region,
      segment: customers.segment,
    })
    .from(transactions)
    .innerJoin(branches, eq(transactions.branchId, branches.id))
    .innerJoin(customers, eq(transactions.customerId, customers.id))
    .where(conditions.length > 0 ? and(...conditions) : undefined);

  const buckets = new Map<string, { label: string; txCount: number; totalValue: number }>();
  for (const r of rawRows) {
    const label =
      args.groupBy === "channel"
        ? r.channel
        : args.groupBy === "branch"
          ? r.branchName
          : args.groupBy === "region"
            ? r.region
            : args.groupBy === "month"
              ? r.txDate.slice(0, 7)
              : args.groupBy === "segment"
                ? r.segment
                : r.status;

    const entry = buckets.get(label) ?? { label, txCount: 0, totalValue: 0 };
    entry.txCount += 1;
    entry.totalValue += r.amount;
    buckets.set(label, entry);
  }

  const rows = Array.from(buckets.values()).map((b) => ({
    [args.groupBy]: b.label,
    txCount: b.txCount,
    totalValue: Number(b.totalValue.toFixed(2)),
    avgTxValue: Number((b.totalValue / b.txCount).toFixed(2)),
  }));

  if (args.groupBy === "month") {
    rows.sort((a, b) => String(a.month).localeCompare(String(b.month)));
  } else {
    rows.sort((a, b) => Number(b.totalValue) - Number(a.totalValue));
  }

  const totalValueSum = Number(
    rows.reduce((s, r) => s + Number(r.totalValue), 0).toFixed(2),
  );
  const totalTxCount = rows.reduce((s, r) => s + Number(r.txCount), 0);

  return {
    datasetsUsed: ["transactions", "branches", "customers"],
    queryPreview: `drizzle.select().from(transactions).innerJoin(branches).innerJoin(customers) -> grouped by ${args.groupBy}`,
    rows,
    summary: {
      groupCount: rows.length,
      totalValueSum,
      totalTxCount,
    },
  };
}

export async function queryCustomerBranchOverview(
  args: z.infer<typeof CustomerBranchOverviewArgsSchema>,
) {
  const conditions = [];
  if (args.region) conditions.push(eq(branches.region, args.region));
  if (args.segment) conditions.push(eq(customers.segment, args.segment));

  const rows = await db
    .select({
      branchName: branches.name,
      city: branches.city,
      region: branches.region,
      segment: customers.segment,
      customerId: customers.id,
      txCount: sql<number>`COUNT(${transactions.id})`,
    })
    .from(customers)
    .innerJoin(branches, eq(customers.branchId, branches.id))
    .leftJoin(transactions, eq(transactions.customerId, customers.id))
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    .groupBy(customers.id, branches.name, branches.city, branches.region, customers.segment);

  const byBranch = new Map<
    string,
    { branch: string; region: string; retailCount: number; smeCount: number; totalCustomers: number; zeroTxCustomers: number }
  >();

  for (const r of rows) {
    const entry = byBranch.get(r.branchName) ?? {
      branch: r.branchName,
      region: r.region,
      retailCount: 0,
      smeCount: 0,
      totalCustomers: 0,
      zeroTxCustomers: 0,
    };
    entry.totalCustomers += 1;
    if (r.segment === "Retail") entry.retailCount += 1;
    else entry.smeCount += 1;
    if (Number(r.txCount) === 0) entry.zeroTxCustomers += 1;
    byBranch.set(r.branchName, entry);
  }

  return {
    datasetsUsed: ["branches", "customers", "transactions"],
    queryPreview: `drizzle.select().from(customers).innerJoin(branches).leftJoin(transactions) -> grouped by branch`,
    rows: Array.from(byBranch.values()).sort((a, b) => b.totalCustomers - a.totalCustomers),
    summary: {
      totalCustomers: rows.length,
      zeroTxCustomers: rows.filter((r) => Number(r.txCount) === 0).length,
    },
  };
}

/** LangChain v1 / LangGraph Read-Only Tools Array */
export const analyticsTools = [
  tool(async () => JSON.stringify(await queryDatabaseSchema()), {
    name: "inspect_database_schema",
    description: "Inspect available banking database tables, columns, enums, and current row counts.",
    schema: z.object({}),
  }),
  tool(async (args) => JSON.stringify(await queryMonthlyOnboardingBySegment(args)), {
    name: "get_monthly_onboarding_by_segment",
    description: "Get monthly onboarding application counts split by Retail and SME segments (ideal for line chart trends).",
    schema: MonthlyOnboardingArgsSchema,
  }),
  tool(async (args) => JSON.stringify(await queryBranchRejectionRates(args)), {
    name: "get_branch_rejection_rates",
    description: "Rank banking branches by onboarding application rejection rate descending (ideal for bar chart).",
    schema: BranchRejectionArgsSchema,
  }),
  tool(async (args) => JSON.stringify(await queryCompareSegmentOnboardingVolumes(args)), {
    name: "compare_segment_onboarding_volumes",
    description: "Compare total, approved, rejected, and pending onboarding application volumes between Retail and SME segments.",
    schema: SegmentVolumeArgsSchema,
  }),
  tool(async (args) => JSON.stringify(await queryRejectionReasonsBreakdown(args)), {
    name: "get_rejection_reasons_breakdown",
    description: "Break down onboarding rejection reasons with counts and percentage share, optionally filtered by branch or segment.",
    schema: RejectionReasonsArgsSchema,
  }),
  tool(async (args) => JSON.stringify(await queryTopCustomersByTransactionValue(args)), {
    name: "get_top_customers_by_transaction_value",
    description: "Return top N customers ranked by cumulative transaction value (defaults to Completed transactions only).",
    schema: TopCustomersArgsSchema,
  }),
  tool(async (args) => JSON.stringify(await queryTransactionAndBranchAnalytics(args)), {
    name: "get_transaction_and_branch_analytics",
    description: "Aggregate transaction volume, count, and average value grouped by channel, branch, region, month, segment, or status.",
    schema: TransactionAnalyticsArgsSchema,
  }),
  tool(async (args) => JSON.stringify(await queryCustomerBranchOverview(args)), {
    name: "get_customer_branch_overview",
    description: "Overview of customers per branch and region split by Retail and SME, including customers with zero transactions.",
    schema: CustomerBranchOverviewArgsSchema,
  }),
];
