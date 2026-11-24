// Persistent database seeder for resume uploads entity
// Aggregates baseline resume upload records from dataset modules

import { db, resumeUploads, conn } from "@/db";
import { GRAD_AI_SWE_UPLOADS } from "./datasets/grad-ai-swe";
import { GO_BACKEND_UPLOADS } from "./datasets/go-backend";

export const SEED_RESUME_UPLOADS = [
  ...GRAD_AI_SWE_UPLOADS,
  ...GO_BACKEND_UPLOADS,
];

// Direct insert assuming a fresh database without existence checks
export async function seedResumeUploads() {
  console.log("Seeding resume uploads...");
  await db.insert(resumeUploads).values(SEED_RESUME_UPLOADS);
  console.log(`Successfully seeded ${SEED_RESUME_UPLOADS.length} resume upload(s).`);
}

// Standalone execution support
if (process.argv[1]?.includes("seeds/resumes")) {
  seedResumeUploads()
    .then(() => conn.end())
    .catch((err) => {
      console.error("Failed to seed resume uploads:", err);
      process.exit(1);
    });
}
