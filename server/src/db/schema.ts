import {
  sqliteTable,
  integer,
  text,
  real,
  index,
} from "drizzle-orm/sqlite-core";

export const REGIONS = ["North", "South", "East", "West", "Central"] as const;
export type Region = (typeof REGIONS)[number];

export const SEGMENTS = ["Retail", "SME"] as const;
export type Segment = (typeof SEGMENTS)[number];

export const APPLICATION_STATUSES = ["Approved", "Rejected", "Pending"] as const;
export type ApplicationStatus = (typeof APPLICATION_STATUSES)[number];

export const KYC_STATUSES = ["Verified", "Pending", "Rejected"] as const;
export type KycStatus = (typeof KYC_STATUSES)[number];

export const TX_TYPES = ["Credit", "Debit"] as const;
export type TxType = (typeof TX_TYPES)[number];

export const TX_CHANNELS = ["UPI", "NEFT", "RTGS", "Card", "Branch"] as const;
export type TxChannel = (typeof TX_CHANNELS)[number];

export const TX_STATUSES = ["Completed", "Failed", "Reversed"] as const;
export type TxStatus = (typeof TX_STATUSES)[number];

export const branches = sqliteTable(
  "branches",
  {
    id: integer("id").primaryKey(),
    code: text("code").notNull().unique(),
    name: text("name").notNull(),
    city: text("city").notNull(),
    region: text("region", { enum: REGIONS }).notNull(),
    openedAt: text("opened_at").notNull(),
  },
  (table) => [index("idx_branches_region").on(table.region)],
);

export const customers = sqliteTable(
  "customers",
  {
    id: integer("id").primaryKey(),
    customerCode: text("customer_code").notNull().unique(),
    fullName: text("full_name").notNull(),
    email: text("email").notNull().unique(),
    segment: text("segment", { enum: SEGMENTS }).notNull(),
    branchId: integer("branch_id")
      .notNull()
      .references(() => branches.id),
    kycStatus: text("kyc_status", { enum: KYC_STATUSES }).notNull(),
    createdAt: text("created_at").notNull(),
  },
  (table) => [
    index("idx_customers_segment").on(table.segment),
    index("idx_customers_branch_id").on(table.branchId),
  ],
);

export const onboardingApplications = sqliteTable(
  "onboarding_applications",
  {
    id: integer("id").primaryKey(),
    applicationCode: text("application_code").notNull().unique(),
    customerId: integer("customer_id")
      .notNull()
      .references(() => customers.id),
    branchId: integer("branch_id")
      .notNull()
      .references(() => branches.id),
    segment: text("segment", { enum: SEGMENTS }).notNull(),
    status: text("status", { enum: APPLICATION_STATUSES }).notNull(),
    rejectionReason: text("rejection_reason"),
    appliedAt: text("applied_at").notNull(),
    reviewedAt: text("reviewed_at"),
  },
  (table) => [
    index("idx_onboarding_branch_status").on(table.branchId, table.status),
    index("idx_onboarding_segment_applied").on(table.segment, table.appliedAt),
  ],
);

export const transactions = sqliteTable(
  "transactions",
  {
    id: integer("id").primaryKey(),
    txRef: text("tx_ref").notNull().unique(),
    customerId: integer("customer_id")
      .notNull()
      .references(() => customers.id),
    branchId: integer("branch_id")
      .notNull()
      .references(() => branches.id),
    amount: real("amount").notNull(),
    type: text("type", { enum: TX_TYPES }).notNull(),
    channel: text("channel", { enum: TX_CHANNELS }).notNull(),
    status: text("status", { enum: TX_STATUSES }).notNull(),
    txDate: text("tx_date").notNull(),
  },
  (table) => [
    index("idx_tx_customer_status").on(table.customerId, table.status),
    index("idx_tx_date").on(table.txDate),
    index("idx_tx_channel").on(table.channel),
  ],
);

export type BranchRow = typeof branches.$inferSelect;
export type CustomerRow = typeof customers.$inferSelect;
export type OnboardingApplicationRow = typeof onboardingApplications.$inferSelect;
export type TransactionRow = typeof transactions.$inferSelect;
