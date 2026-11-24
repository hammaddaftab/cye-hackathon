// Server-side hydrator for dataset JSON files into typed seed records

import type { Job } from "@/entities/job";
import { normalizeSkill, normalizeFieldOfStudy } from "@/lib/normalization/server";

interface RawSeedJob extends Omit<Job, "createdAt" | "updatedAt" | "skills_required" | "skills_preferred" | "education_min"> {
  skills_required: Array<{ active: boolean; skill: string; blocking: boolean }>;
  skills_preferred: Array<{ active: boolean; skill: string; blocking: boolean }>;
  education_min: {
    active: boolean;
    degree_level: Job["education_min"]["degree_level"];
    field: string;
    blocking: boolean;
  };
  createdAt: string;
  updatedAt: string;
}

export interface RawSeedUpload {
  id: string;
  filename: string;
  size: number;
  contentType: string;
  blobUrl: string;
  pathname: string;
  hash: string;
  jobId: string;
  candidateId: string | null;
  status: string;
  errorMessage: string | null;
  createdAt: string;
  updatedAt: string;
}

// Hydrates a raw job.json into a normalized Job entity with Date timestamps
export function hydrateSeedJob(raw: unknown): Job {
  const j = raw as RawSeedJob;
  return {
    ...j,
    skills_required: j.skills_required.map((s) => ({
      ...s,
      skill: normalizeSkill(s.skill),
    })),
    skills_preferred: j.skills_preferred.map((s) => ({
      ...s,
      skill: normalizeSkill(s.skill),
    })),
    education_min: (j.education_min.active
      ? {
          ...j.education_min,
          field: normalizeFieldOfStudy(j.education_min.field),
        }
      : j.education_min) as Job["education_min"],
    createdAt: new Date(j.createdAt),
    updatedAt: new Date(j.updatedAt),
  };
}

// Hydrates raw uploads.json entries with Date timestamps
export function hydrateSeedUploads(rawUploads: unknown) {
  return (rawUploads as RawSeedUpload[]).map((u) => ({
    ...u,
    createdAt: new Date(u.createdAt),
    updatedAt: new Date(u.updatedAt),
  }));
}
