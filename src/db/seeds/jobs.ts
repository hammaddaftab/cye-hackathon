// Persistent database seeder for jobs entity
// Aggregates baseline job specifications from dataset modules

import { db, jobs, conn } from "@/db";
import type { Job } from "@/entities/job";
import { GRAD_AI_SWE_JOB } from "./datasets/grad-ai-swe";
import { GO_BACKEND_JOB } from "./datasets/go-backend";

export const SEED_JOBS: Job[] = [GRAD_AI_SWE_JOB, GO_BACKEND_JOB];

// Seed function for jobs (must run before candidate seeds due to foreign key constraints)
export async function seedJobs() {
  console.log("Seeding jobs...");
  await db.insert(jobs).values(SEED_JOBS);
  console.log(`Successfully seeded ${SEED_JOBS.length} job(s).`);
}

// Standalone execution support
if (process.argv[1]?.includes("seeds/jobs")) {
  seedJobs()
    .then(() => conn.end())
    .catch((err) => {
      console.error("Failed to seed jobs:", err);
      process.exit(1);
    });
}
