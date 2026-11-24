// Thin loader for the NUST BSCS 2025 AI/ML & Full-Stack dataset

import type { ParsedCandidateProfile } from "@/entities/candidate";
import { GRAD_AI_SWE_JOB } from "./job";
import rawGroups from "../../../../../data/datasets/nust-bscs-2025/source/groups.json";
import rawProfiles from "../../../../../data/datasets/nust-bscs-2025/derived/profiles.json";
import rawUploads from "../../../../../data/datasets/nust-bscs-2025/derived/uploads.json";
import { hydrateSeedUploads } from "../../loadDataset";

export const GRAD_AI_SWE_CANDIDATES = rawProfiles as unknown as ParsedCandidateProfile[];
export const GRAD_AI_SWE_UPLOADS = hydrateSeedUploads(rawUploads);
export const GRAD_AI_SWE_GROUPS = rawGroups.groups;
export const GRAD_AI_SWE_GROUP_MEMBERSHIPS = rawGroups.memberships;

export { GRAD_AI_SWE_JOB };

export const GRAD_AI_SWE_DATASET = {
  job: GRAD_AI_SWE_JOB,
  candidates: GRAD_AI_SWE_CANDIDATES,
  uploads: GRAD_AI_SWE_UPLOADS,
  groups: GRAD_AI_SWE_GROUPS,
  memberships: GRAD_AI_SWE_GROUP_MEMBERSHIPS,
};
