// Persistent database seeder for candidate groups and subgroups
// Aggregates group hierarchies and memberships from dataset modules

import { db, groups, candidateGroupMemberships, conn } from "@/db";
import { GO_BACKEND_GROUPS, GO_BACKEND_GROUP_MEMBERSHIPS } from "./datasets/go-backend";
import { GRAD_AI_SWE_GROUPS, GRAD_AI_SWE_GROUP_MEMBERSHIPS } from "./datasets/grad-ai-swe";

export const SEED_GROUPS = [...GO_BACKEND_GROUPS, ...GRAD_AI_SWE_GROUPS];
export const SEED_GROUP_MEMBERSHIPS = [
  ...GO_BACKEND_GROUP_MEMBERSHIPS,
  ...GRAD_AI_SWE_GROUP_MEMBERSHIPS,
];

export async function seedGroups() {
  console.log("Seeding persistent groups and subgroups...");

  for (const g of SEED_GROUPS) {
    await db
      .insert(groups)
      .values({
        id: g.id,
        jobId: g.jobId,
        parentId: g.parentId,
        name: g.name,
        description: g.description,
        createdAt: new Date(),
        updatedAt: new Date(),
      })
      .onConflictDoNothing();
  }

  for (const m of SEED_GROUP_MEMBERSHIPS) {
    await db
      .insert(candidateGroupMemberships)
      .values({
        id: `cgm_${m.groupId}_${m.candidateId}`,
        groupId: m.groupId,
        candidateId: m.candidateId,
        addedAt: new Date(),
      })
      .onConflictDoNothing();
  }

  console.log(
    `Seeded ${SEED_GROUPS.length} persistent groups and ${SEED_GROUP_MEMBERSHIPS.length} memberships successfully.`
  );
}

// Standalone execution support
if (process.argv[1]?.includes("groups.ts") || process.argv[1]?.endsWith("groups")) {
  seedGroups()
    .then(() => conn.end())
    .catch((err) => {
      console.error("Groups seed failed:", err);
      process.exit(1);
    });
}
