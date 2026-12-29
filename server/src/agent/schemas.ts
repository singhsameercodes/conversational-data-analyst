import { z } from "zod";
import {
  APPLICATION_STATUSES,
  REGIONS,
  SEGMENTS,
  TX_TYPES,
} from "../db/schema.js";

export const MonthlyOnboardingArgsSchema = z.object({
  status: z.enum(APPLICATION_STATUSES).optional(),
  year: z.number().int().min(2020).max(2030).optional(),
});

export const BranchRejectionArgsSchema = z.object({
  limit: z.number().int().min(1).max(25).default(10),
  minApplications: z.number().int().min(1).max(100).default(1),
  region: z.enum(REGIONS).optional(),
});

export const SegmentVolumeArgsSchema = z.object({
  region: z.enum(REGIONS).optional(),
  monthFrom: z.string().regex(/^\d{4}-\d{2}$/).optional(),
  monthTo: z.string().regex(/^\d{4}-\d{2}$/).optional(),
});

export const RejectionReasonsArgsSchema = z.object({
  branchName: z.string().trim().min(1).max(80).optional(),
  segment: z.enum(SEGMENTS).optional(),
  limit: z.number().int().min(1).max(20).default(10),
});

export const TopCustomersArgsSchema = z.object({
  limit: z.number().int().min(1).max(25).default(5),
  segment: z.enum(SEGMENTS).optional(),
  type: z.enum(TX_TYPES).optional(),
  includeNonCompleted: z.boolean().default(false),
});

export const TransactionAnalyticsArgsSchema = z.object({
  groupBy: z.enum(["channel", "branch", "region", "month", "segment", "status"]),
  type: z.enum(TX_TYPES).optional(),
  includeNonCompleted: z.boolean().default(false),
});

export const CustomerBranchOverviewArgsSchema = z.object({
  region: z.enum(REGIONS).optional(),
  segment: z.enum(SEGMENTS).optional(),
});
