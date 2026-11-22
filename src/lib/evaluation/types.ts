import type { ParsedCandidateProfile } from "@/entities/candidate";
import type { ReviewDecision } from "@/entities/review";
import type { CompensationBandRequirement } from "@/entities/job";
import type {
  EvaluatedRequirement,
  EvaluatedExperienceRequirement,
  EvaluatedEducationRequirement,
} from "./evaluationStatuses";
import type {
  EvaluatedSkillsRequirement,
  SkillEvaluatorOutput,
} from "./skillEvaluator";
import type {
  EvaluatedLogisticsRequirement,
  LogisticsEvaluatorOutput,
} from "./logisticsEvaluator";

export type {
  EvaluatedSkillsRequirement,
  SkillEvaluatorOutput,
  EvaluatedLogisticsRequirement,
  LogisticsEvaluatorOutput,
};

export type QueueSortOption = "latest" | "oldest";

export interface CandidateReviewItem {
  candidate: ParsedCandidateProfile;
  jobId?: string;
  evaluations: EvaluatedRequirement[];
  decision: ReviewDecision;
  decidedAt?: string | null;
  previousDecision?: ReviewDecision | null;
  syncStatus?: "saved" | "saving" | "failed";

  // Direct concept evaluator outputs (null if criterion was disabled/inactive)
  experience: EvaluatedExperienceRequirement | null;
  skills: EvaluatedSkillsRequirement | null;
  education: EvaluatedEducationRequirement | null;
  logistics: EvaluatedLogisticsRequirement | null;

  // Knockout sorting and queue metrics
  blockingItems: EvaluatedRequirement[];
  isAllBlockingConfirmed: boolean;
  hasContradicted: boolean;
  hasAmbiguous: boolean;
  verifiedYearsExperience: number;
  compensationBand?: CompensationBandRequirement | null;
  targetDegreeLevel?: string | null;
}
