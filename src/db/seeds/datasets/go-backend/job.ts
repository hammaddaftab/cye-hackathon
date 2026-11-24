// Thin loader for the Go Backend job specification

import type { Job } from "@/entities/job";
import rawJob from "../../../../../data/datasets/go-backend/source/job.json";
import { hydrateSeedJob } from "../../loadDataset";

export const GO_BACKEND_JOB: Job = hydrateSeedJob(rawJob);
