// Persistent database seeder for candidates entity
// Aggregates parsed candidate profiles from dataset modules

import { db, candidates, conn } from "@/db";
import type { ParsedCandidateProfile } from "@/entities/candidate";
import { candidateProfileToRow } from "@/entities/candidate";
import { GRAD_AI_SWE_CANDIDATES } from "./datasets/grad-ai-swe";
import { GO_BACKEND_CANDIDATES } from "./datasets/go-backend";

export const SEED_CANDIDATES: ParsedCandidateProfile[] = [
  ...GRAD_AI_SWE_CANDIDATES,
  ...GO_BACKEND_CANDIDATES,
];

// Seed function for candidates (must run after seedJobs due to appliedJobId FK constraint)
export async function seedCandidates() {
  console.log("Seeding candidates...");
  const rows = SEED_CANDIDATES.map(candidateProfileToRow);
  await db.insert(candidates).values(rows);
  console.log(`Successfully seeded ${rows.length} candidate(s).`);
}

// Standalone execution support
if (process.argv[1]?.includes("seeds/candidates")) {
  seedCandidates()
    .then(() => conn.end())
    .catch((err) => {
      console.error("Failed to seed candidates:", err);
      process.exit(1);
    });
}
