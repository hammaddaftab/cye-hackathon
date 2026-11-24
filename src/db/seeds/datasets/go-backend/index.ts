// Thin loader for the Go Backend synthetic demo dataset

import { GO_BACKEND_JOB } from "./job";
import { GO_BACKEND_CANDIDATES } from "./candidates";
import rawGroups from "../../../../../data/datasets/go-backend/source/groups.json";
import rawUploads from "../../../../../data/datasets/go-backend/derived/uploads.json";
import { hydrateSeedUploads } from "../../loadDataset";

export const GO_BACKEND_UPLOADS = hydrateSeedUploads(rawUploads);
export const GO_BACKEND_GROUPS = rawGroups.groups;
export const GO_BACKEND_GROUP_MEMBERSHIPS = rawGroups.memberships;

export { GO_BACKEND_JOB, GO_BACKEND_CANDIDATES };

export const GO_BACKEND_DATASET = {
  job: GO_BACKEND_JOB,
  candidates: GO_BACKEND_CANDIDATES,
  uploads: GO_BACKEND_UPLOADS,
  groups: GO_BACKEND_GROUPS,
  memberships: GO_BACKEND_GROUP_MEMBERSHIPS,
};
