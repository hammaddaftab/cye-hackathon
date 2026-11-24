// Client-safe thin loader for the Go Backend synthetic demo candidate profiles

import type { ParsedCandidateProfile } from "@/entities/candidate";
import p01 from "../../../../../data/datasets/go-backend/source/profiles/01-tariq.json";
import p02 from "../../../../../data/datasets/go-backend/source/profiles/02-hamza.json";
import p03 from "../../../../../data/datasets/go-backend/source/profiles/03-saad.json";
import p04 from "../../../../../data/datasets/go-backend/source/profiles/04-bilal.json";
import p05 from "../../../../../data/datasets/go-backend/source/profiles/05-usman.json";
import p07 from "../../../../../data/datasets/go-backend/source/profiles/07-ayesha.json";
import p08 from "../../../../../data/datasets/go-backend/source/profiles/08-farhan.json";
import p09 from "../../../../../data/datasets/go-backend/source/profiles/09-omer.json";
import p10 from "../../../../../data/datasets/go-backend/source/profiles/10-zainab.json";

export const GO_BACKEND_CANDIDATES: ParsedCandidateProfile[] = [
  p01,
  p02,
  p03,
  p04,
  p05,
  p07,
  p08,
  p09,
  p10,
] as unknown as ParsedCandidateProfile[];
