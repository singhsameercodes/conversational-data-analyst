import fs from "node:fs";
import path from "node:path";
import { createClient, type Client } from "@libsql/client";
import { drizzle, type LibSQLDatabase } from "drizzle-orm/libsql";
import * as schema from "./schema.js";

function ensureDataDir(databaseUrl: string): void {
  if (!databaseUrl.startsWith("file:")) return;
  const rawFilePath = databaseUrl.slice("file:".length);
  if (rawFilePath === ":memory:") return;
  const dir = path.dirname(path.resolve(rawFilePath));
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

export interface DatabaseBundle {
  client: Client;
  db: LibSQLDatabase<typeof schema>;
  ensureSchema: () => Promise<void>;
}

export function createDatabase(databaseUrl: string): DatabaseBundle {
  ensureDataDir(databaseUrl);
  const client = createClient({ url: databaseUrl });
  const db = drizzle(client, { schema });

  async function ensureSchema(): Promise<void> {
    await client.execute("PRAGMA foreign_keys = ON;");
    await client.batch(
      [
        `CREATE TABLE IF NOT EXISTS branches (
          id INTEGER PRIMARY KEY NOT NULL,
          code TEXT NOT NULL UNIQUE,
          name TEXT NOT NULL,
          city TEXT NOT NULL,
          region TEXT NOT NULL CHECK(region IN ('North','South','East','West','Central')),
          opened_at TEXT NOT NULL
        );`,
        `CREATE TABLE IF NOT EXISTS customers (
          id INTEGER PRIMARY KEY NOT NULL,
          customer_code TEXT NOT NULL UNIQUE,
          full_name TEXT NOT NULL,
          email TEXT NOT NULL UNIQUE,
          segment TEXT NOT NULL CHECK(segment IN ('Retail','SME')),
          branch_id INTEGER NOT NULL REFERENCES branches(id),
          kyc_status TEXT NOT NULL CHECK(kyc_status IN ('Verified','Pending','Rejected')),
          created_at TEXT NOT NULL
        );`,
        `CREATE TABLE IF NOT EXISTS onboarding_applications (
          id INTEGER PRIMARY KEY NOT NULL,
          application_code TEXT NOT NULL UNIQUE,
          customer_id INTEGER NOT NULL REFERENCES customers(id),
          branch_id INTEGER NOT NULL REFERENCES branches(id),
          segment TEXT NOT NULL CHECK(segment IN ('Retail','SME')),
          status TEXT NOT NULL CHECK(status IN ('Approved','Rejected','Pending')),
          rejection_reason TEXT,
          applied_at TEXT NOT NULL,
          reviewed_at TEXT
        );`,
        `CREATE TABLE IF NOT EXISTS transactions (
          id INTEGER PRIMARY KEY NOT NULL,
          tx_ref TEXT NOT NULL UNIQUE,
          customer_id INTEGER NOT NULL REFERENCES customers(id),
          branch_id INTEGER NOT NULL REFERENCES branches(id),
          amount REAL NOT NULL CHECK(amount > 0),
          type TEXT NOT NULL CHECK(type IN ('Credit','Debit')),
          channel TEXT NOT NULL CHECK(channel IN ('UPI','NEFT','RTGS','Card','Branch')),
          status TEXT NOT NULL CHECK(status IN ('Completed','Failed','Reversed')),
          tx_date TEXT NOT NULL
        );`,
        `CREATE INDEX IF NOT EXISTS idx_branches_region ON branches(region);`,
        `CREATE INDEX IF NOT EXISTS idx_customers_segment ON customers(segment);`,
        `CREATE INDEX IF NOT EXISTS idx_customers_branch_id ON customers(branch_id);`,
        `CREATE INDEX IF NOT EXISTS idx_onboarding_branch_status ON onboarding_applications(branch_id, status);`,
        `CREATE INDEX IF NOT EXISTS idx_onboarding_segment_applied ON onboarding_applications(segment, applied_at);`,
        `CREATE INDEX IF NOT EXISTS idx_tx_customer_status ON transactions(customer_id, status);`,
        `CREATE INDEX IF NOT EXISTS idx_tx_date ON transactions(tx_date);`,
        `CREATE INDEX IF NOT EXISTS idx_tx_channel ON transactions(channel);`,
      ],
      "write",
    );
  }

  return { client, db, ensureSchema };
}

const defaultDatabaseUrl = process.env.DATABASE_URL ?? "file:./data/banking.db";
export const database = createDatabase(defaultDatabaseUrl);
export const db = database.db;
export const sqliteClient = database.client;
export const ensureSchema = database.ensureSchema;
