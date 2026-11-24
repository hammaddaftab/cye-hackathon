// Thin loader for the NUST BSCS 2025 AI/ML & Full-Stack job specification

import type { Job } from "@/entities/job";
import rawJob from "../../../../../data/datasets/nust-bscs-2025/source/job.json";
import { hydrateSeedJob } from "../../loadDataset";

export const GRAD_AI_SWE_JOB: Job = hydrateSeedJob(rawJob);
