import "dotenv/config";
import { count } from "drizzle-orm";
import { db, ensureSchema } from "./index.js";
import {
  branches,
  customers,
  onboardingApplications,
  transactions,
  type ApplicationStatus,
  type Region,
  type Segment,
  type TxChannel,
  type TxStatus,
  type TxType,
} from "./schema.js";

/** Deterministic Mulberry32 PRNG so every seed run is 100% reproducible. */
function createRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state += 0x6d2b79f5;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pad(n: number, size: number): string {
  return String(n).padStart(size, "0");
}

function addDays(isoDate: string, days: number): string {
  const date = new Date(`${isoDate}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

interface BranchSeed {
  id: number;
  code: string;
  name: string;
  city: string;
  region: Region;
  openedAt: string;
  rejectionProb: number;
  pendingProb: number;
}

const BRANCH_SEEDS: BranchSeed[] = [
  { id: 1, code: "BR-MUM-01", name: "Mumbai Fort Branch", city: "Mumbai", region: "West", openedAt: "2018-03-15", rejectionProb: 0.1, pendingProb: 0.12 },
  { id: 2, code: "BR-BLR-01", name: "Bengaluru Indiranagar", city: "Bengaluru", region: "South", openedAt: "2019-06-01", rejectionProb: 0.08, pendingProb: 0.1 },
  { id: 3, code: "BR-DEL-01", name: "Delhi Connaught Place", city: "New Delhi", region: "North", openedAt: "2017-11-20", rejectionProb: 0.18, pendingProb: 0.12 },
  { id: 4, code: "BR-SRT-01", name: "Surat Diamond Plaza", city: "Surat", region: "West", openedAt: "2021-01-10", rejectionProb: 0.44, pendingProb: 0.1 },
  { id: 5, code: "BR-KOL-01", name: "Kolkata Park Street", city: "Kolkata", region: "East", openedAt: "2018-09-05", rejectionProb: 0.36, pendingProb: 0.12 },
  { id: 6, code: "BR-HYD-01", name: "Hyderabad Hitech City", city: "Hyderabad", region: "South", openedAt: "2020-02-14", rejectionProb: 0.14, pendingProb: 0.14 },
  { id: 7, code: "BR-IND-01", name: "Indore Vijay Nagar", city: "Indore", region: "Central", openedAt: "2020-08-22", rejectionProb: 0.22, pendingProb: 0.12 },
  { id: 8, code: "BR-PUN-01", name: "Pune Koregaon Park", city: "Pune", region: "West", openedAt: "2019-10-30", rejectionProb: 0.15, pendingProb: 0.1 },
  { id: 9, code: "BR-CHE-01", name: "Chennai T Nagar", city: "Chennai", region: "South", openedAt: "2018-05-18", rejectionProb: 0.2, pendingProb: 0.11 },
  { id: 10, code: "BR-JAI-01", name: "Jaipur MI Road", city: "Jaipur", region: "North", openedAt: "2021-07-07", rejectionProb: 0.29, pendingProb: 0.11 },
];

const RETAIL_NAMES: string[] = [
  "Aarav Sharma", "Diya Patel", "Vihaan Verma", "Ananya Iyer", "Reyansh Nair",
  "Ishaan Gupta", "Saanvi Mehta", "Arjun Reddy", "Myra Joshi", "Kabir Malhotra",
  "Aditi Rao", "Rohan Kulkarni", "Meera Desai", "Siddharth Jain", "Kavya Menon",
  "Karan Bansal", "Neha Choudhary", "Vikram Singh", "Priya Agarwal", "Dev Kapoor",
  "Riya Thakur", "Nikhil Sinha", "Pooja Mishra", "Aryan Saxena", "Tanvi Bhatt",
  "Harsh Tiwari", "Shreya Ghosh", "Manav Sengupta", "Simran Gill", "Varun Khanna",
  "Kriti Dubey", "Yash Goyal", "Sneha Pillai", "Pranav Gokhale", "Nisha Hegde",
  "Tushar Rawat", "Pallavi Naik", "Kunal Arora", "Swati Joshi", "Raghavendra Rao",
];

const SME_NAMES: string[] = [
  "Apex Textiles Pvt Ltd", "Horizon Logistics LLP", "Meridian Agro Foods", "Nova Pharma Distributors", "Quantum Steel Works",
  "Vertex Cloud Solutions", "Surya Solar Energy", "Crescent Medical Supplies", "Deccan Precision Tools", "Orion Packaging Corp",
  "Sterling Auto Spares", "Vanguard Infra Projects", "Pinnacle Cold Chain", "Bluewave Marine Exports", "Zenith Electricals",
  "Greenleaf Organics LLP", "Atlas Engineering Co", "Bharat Paper Mills", "Kaveri Dairy Ventures", "Narmada Building Materials",
];

const REJECTION_REASONS: string[] = [
  "Incomplete KYC",
  "Low Credit Score",
  "Document Mismatch",
  "Address Verification Failed",
  "Sanctions Flag",
];

const MONTHLY_RETAIL_TARGET = [10, 11, 13, 12, 14, 15, 14, 16, 17, 19, 18, 16]; // sum = 175
const MONTHLY_SME_TARGET = [4, 5, 6, 5, 7, 7, 6, 8, 9, 10, 9, 9]; // sum = 85

export async function seedDatabase(): Promise<{
  branches: number;
  customers: number;
  onboardingApplications: number;
  transactions: number;
}> {
  const rng = createRng(20261229);
  await ensureSchema();

  // Clear in reverse FK order for idempotent re-seeding
  await db.delete(transactions);
  await db.delete(onboardingApplications);
  await db.delete(customers);
  await db.delete(branches);

  await db.insert(branches).values(
    BRANCH_SEEDS.map(({ id, code, name, city, region, openedAt }) => ({
      id,
      code,
      name,
      city,
      region,
      openedAt,
    })),
  );

  const customerRows: Array<typeof customers.$inferInsert> = [];
  for (let i = 0; i < 40; i++) {
    const id = i + 1;
    const branchId = (i % 10) + 1;
    const month = (i % 12) + 1;
    const day = ((i * 3) % 25) + 1;
    customerRows.push({
      id,
      customerCode: `CUST-${1000 + id}`,
      fullName: RETAIL_NAMES[i] ?? `Retail Customer ${id}`,
      email: `retail.${id}@examplebank.in`,
      segment: "Retail",
      branchId,
      kycStatus: i >= 38 ? "Pending" : i % 11 === 0 ? "Rejected" : "Verified",
      createdAt: `2026-${pad(month, 2)}-${pad(day, 2)}`,
    });
  }

  for (let i = 0; i < 20; i++) {
    const id = 41 + i;
    const branchId = (i % 10) + 1;
    const month = (i % 12) + 1;
    const day = ((i * 5) % 25) + 1;
    customerRows.push({
      id,
      customerCode: `CUST-${1000 + id}`,
      fullName: SME_NAMES[i] ?? `SME Enterprise ${id}`,
      email: `sme.${id}@examplebank.in`,
      segment: "SME",
      branchId,
      kycStatus: i % 9 === 0 ? "Pending" : "Verified",
      createdAt: `2026-${pad(month, 2)}-${pad(day, 2)}`,
    });
  }

  await db.insert(customers).values(customerRows);

  const applicationRows: Array<typeof onboardingApplications.$inferInsert> = [];
  let appId = 1;

  for (let monthIdx = 0; monthIdx < 12; monthIdx++) {
    const month = monthIdx + 1;
    const targets: Array<{ segment: Segment; total: number }> = [
      { segment: "Retail", total: MONTHLY_RETAIL_TARGET[monthIdx] ?? 12 },
      { segment: "SME", total: MONTHLY_SME_TARGET[monthIdx] ?? 6 },
    ];

    for (const { segment, total } of targets) {
      for (let k = 0; k < total; k++) {
        const customerPoolStart = segment === "Retail" ? 1 : 41;
        const customerPoolSize = segment === "Retail" ? 40 : 20;
        const customerId =
          customerPoolStart + Math.floor(rng() * customerPoolSize);
        const branchIdx = (appId + monthIdx + (k % 3)) % BRANCH_SEEDS.length;
        const branch = BRANCH_SEEDS[branchIdx] ?? BRANCH_SEEDS[0]!;
        const roll = rng();
        let status: ApplicationStatus = "Approved";
        if (roll < branch.rejectionProb) {
          status = "Rejected";
        } else if (roll < branch.rejectionProb + branch.pendingProb) {
          status = "Pending";
        }

        const day = 1 + Math.floor(rng() * 27);
        const appliedAt = `2026-${pad(month, 2)}-${pad(day, 2)}`;
        const reviewedAt =
          status === "Pending" ? null : addDays(appliedAt, 2 + Math.floor(rng() * 7));
        const rejectionReason =
          status === "Rejected"
            ? REJECTION_REASONS[
                Math.floor(rng() * REJECTION_REASONS.length)
              ] ?? "Incomplete KYC"
            : null;

        applicationRows.push({
          id: appId,
          applicationCode: `APP-2026-${pad(appId, 4)}`,
          customerId,
          branchId: branch.id,
          segment,
          status,
          rejectionReason,
          appliedAt,
          reviewedAt,
        });
        appId++;
      }
    }
  }

  await db.insert(onboardingApplications).values(applicationRows);

  const vipConfigs: Array<{ customerId: number; branchId: number; amounts: number[] }> = [
    { customerId: 41, branchId: 1, amounts: [950000, 1120000, 880000, 1050000, 820000] },
    { customerId: 42, branchId: 2, amounts: [820000, 910000, 760000, 840000, 720000] },
    { customerId: 43, branchId: 3, amounts: [740000, 680000, 790000, 650000, 610000] },
    { customerId: 1, branchId: 1, amounts: [580000, 620000, 540000, 590000, 510000] },
    { customerId: 44, branchId: 4, amounts: [510000, 480000, 530000, 460000, 440000] },
  ];

  const txRows: Array<typeof transactions.$inferInsert> = [];
  let txId = 1;

  for (const vip of vipConfigs) {
    vip.amounts.forEach((amount, idx) => {
      const month = idx * 2 + 2;
      const day = 8 + idx * 3;
      txRows.push({
        id: txId,
        txRef: `TXN-2026-${pad(txId, 5)}`,
        customerId: vip.customerId,
        branchId: vip.branchId,
        amount,
        type: idx % 3 === 0 ? "Debit" : "Credit",
        channel: idx % 2 === 0 ? "RTGS" : "NEFT",
        status: "Completed",
        txDate: `2026-${pad(month, 2)}-${pad(day, 2)}`,
      });
      txId++;
    });
  }

  const eligibleCustomerIds = customerRows
    .map((c) => c.id!)
    .filter((id) => id !== 39 && id !== 40 && !vipConfigs.some((v) => v.customerId === id));

  const channels: TxChannel[] = ["UPI", "UPI", "UPI", "Card", "Card", "NEFT", "NEFT", "RTGS", "Branch"];

  for (let i = 0; i < 495; i++) {
    const customerId =
      eligibleCustomerIds[Math.floor(rng() * eligibleCustomerIds.length)] ?? 2;
    const customer = customerRows[customerId - 1];
    const segment = customer?.segment ?? "Retail";
    const branchId = customer?.branchId ?? ((i % 10) + 1);
    const channel = channels[Math.floor(rng() * channels.length)] ?? "UPI";
    const type: TxType = rng() < 0.56 ? "Credit" : "Debit";

    let status: TxStatus = "Completed";
    if (i < 15) {
      status = "Failed";
    } else if (i < 25) {
      status = "Reversed";
    }

    const baseAmount =
      segment === "SME"
        ? 18000 + Math.floor(rng() * 110000)
        : 800 + Math.floor(rng() * 32000);
    const month = 1 + Math.floor(rng() * 12);
    const day = 1 + Math.floor(rng() * 27);

    txRows.push({
      id: txId,
      txRef: `TXN-2026-${pad(txId, 5)}`,
      customerId,
      branchId,
      amount: Math.round(baseAmount * 100) / 100,
      type,
      channel,
      status,
      txDate: `2026-${pad(month, 2)}-${pad(day, 2)}`,
    });
    txId++;
  }

  const chunkSize = 100;
  for (let i = 0; i < txRows.length; i += chunkSize) {
    await db.insert(transactions).values(txRows.slice(i, i + chunkSize));
  }

  const [bCount] = await db.select({ value: count() }).from(branches);
  const [cCount] = await db.select({ value: count() }).from(customers);
  const [aCount] = await db.select({ value: count() }).from(onboardingApplications);
  const [tCount] = await db.select({ value: count() }).from(transactions);

  return {
    branches: Number(bCount?.value ?? 0),
    customers: Number(cCount?.value ?? 0),
    onboardingApplications: Number(aCount?.value ?? 0),
    transactions: Number(tCount?.value ?? 0),
  };
}

const isDirectRun =
  process.argv[1] !== undefined &&
  process.argv[1].replaceAll("\\", "/").endsWith("/seed.ts");

if (isDirectRun) {
  seedDatabase()
    .then((summary) => {
      console.log("Database seeded successfully:", summary);
      process.exit(0);
    })
    .catch((err: unknown) => {
      console.error("Failed to seed database:", err);
      process.exit(1);
    });
}
