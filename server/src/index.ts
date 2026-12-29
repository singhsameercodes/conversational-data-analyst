import { count } from "drizzle-orm";
import { createApp } from "./app.js";
import { env } from "./config/env.js";
import { db, ensureSchema } from "./db/index.js";
import { branches } from "./db/schema.js";
import { seedDatabase } from "./db/seed.js";

async function bootstrap() {
  await ensureSchema();

  const [branchRow] = await db.select({ value: count() }).from(branches);
  if ((branchRow?.value ?? 0) === 0) {
    console.log("Database is empty. Seeding initial data...");
    await seedDatabase();
    console.log("Seed completed.");
  }

  const app = createApp();
  app.listen(env.PORT, () => {
    console.log(`Server listening on http://localhost:${env.PORT}`);
  });
}

bootstrap().catch((error) => {
  console.error("Failed to start server:", error);
  process.exit(1);
});
