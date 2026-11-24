// Database reset script: drops and recreates public schema, applies migrations,
// and runs offline seeders (jobs only with --clean / --jobs-only, or full dataset seed).

import { conn } from "@/db";
import { execSync } from "child_process";

async function reset() {
  console.log("Dropping and recreating public schema...");
  await conn.unsafe("DROP SCHEMA IF EXISTS public CASCADE; CREATE SCHEMA public;");
  await conn.unsafe("DROP SCHEMA IF EXISTS drizzle CASCADE;");
  await conn.end();

  console.log("Applying all migrations...");
  execSync("npx drizzle-kit migrate", { stdio: "inherit" });

  const isCleanJobsOnly = process.argv.includes("--jobs-only") || process.argv.includes("--clean");

  if (isCleanJobsOnly) {
    console.log("\nSeeding job requirements only (--clean)...");
    execSync("npm run db:seed:jobs", { stdio: "inherit" });
    console.log("Fresh database state initialized successfully (jobs only).");
    return;
  }

  console.log("\nSeeding all datasets offline...");
  execSync("npm run db:seed", { stdio: "inherit" });
  console.log("\nFresh database initialized and seeded successfully.");
}

reset().catch((error) => {
  console.error("Database reset failed:", error);
  process.exit(1);
});
