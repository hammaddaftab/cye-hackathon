// Thin loader for the precomputed Mechanism E Top Candidates Tournament result (NUST BSCS 2025 pool)

import type { TopCandidatesRankingResult } from "@/entities/extraction/matching/topCandidatesRanking";
import rawTournament from "../../../../data/datasets/nust-bscs-2025/derived/precomputed-tournament.json";

export const PRECOMPUTED_GRAD_AI_TOURNAMENT = rawTournament as unknown as TopCandidatesRankingResult;
