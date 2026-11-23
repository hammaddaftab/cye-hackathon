export const dynamic = "force-dynamic";

import React from "react";
import { jobsService } from "@/features/jobs/server";
import { candidatesService } from "@/services/candidatesService";
import { buildReviewQueue } from "@/lib/evaluation";
import { reviewsService } from "@/features/review/server";
import { ReviewQueuePage } from "@/features/review/views/queue/ReviewQueuePage";
import { groupsService } from "@/features/groups/server";

import type { QueueFilterTab } from "@/entities/review";

export default async function ReviewPage({
  searchParams,
}: {
  searchParams?: Promise<{
    jobId?: string;
    candidateIndex?: string;
    tab?: string;
    city?: string;
    university?: string;
    group?: string;
    sort?: string;
  }>;
}) {
  const params = searchParams ? await searchParams : {};
  const jobs = await jobsService.getAllJobs();
  const requestedJob = params.jobId ? await jobsService.getJobById(params.jobId) : null;
  const activeJob =
    requestedJob ||
    jobs[0] ||
    (await jobsService.getJobById("job-grad-ai-swe")) ||
    (await jobsService.getJobById("job-go-backend"));

  if (!activeJob) {
    return (
      <div className="p-8 text-center text-on-surface">
        No active job position found to review.
      </div>
    );
  }

  // Parallelize independent database queries to eliminate waterfalls
  const [jobCandidates, priorDecisions, persistedGroups] = await Promise.all([
    candidatesService.getAllCandidates({ jobId: activeJob.id }),
    reviewsService.getDecisionsForJob(activeJob.id),
    groupsService.getGroupsForJob(activeJob.id),
  ]);
  const queue = buildReviewQueue(jobCandidates, activeJob, priorDecisions);

  const initialIndex = params.candidateIndex ? parseInt(params.candidateIndex, 10) : 0;

  return (
    <ReviewQueuePage
      initialJob={activeJob}
      initialQueue={queue}
      initialPersistedGroups={persistedGroups}
      initialIndex={isNaN(initialIndex) ? 0 : initialIndex}
      initialTab={(params.tab as QueueFilterTab) || "all"}
      initialCity={params.city || null}
      initialUniversity={params.university || null}
      initialGroupId={params.group || null}
      initialSort={params.sort === "oldest" ? "oldest" : "latest"}
    />
  );
}
