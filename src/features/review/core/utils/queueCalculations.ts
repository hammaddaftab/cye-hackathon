import type { QueryGroup } from "../../types";
import type { QueueFilterTab } from "@/entities/review";
import {
  computeVerifiedFullTimeYears,
  sortCandidateReviewQueue,
  type CandidateReviewItem,
  type QueueSortOption,
} from "@/lib/evaluation";
import { isDefaultGroup } from "./reviewQueryParams";

export interface ReviewStats {
  totalCount: number;
  decisionsMade: number;
  keptCount: number;
  flaggedCount: number;
  passedCount: number;
  fastClearCount: number;
}

export interface TabCounts {
  all: number;
  fastClear: number;
  needsAttention: number;
  contradicted: number;
}

export type { QueueSortOption };

export interface QueueFilterOptions {
  selectedGroupId?: string | null;
  selectedCity?: string | null;
  selectedUniversity?: string | null;
  activeTab?: QueueFilterTab;
  queryGroups?: QueryGroup[];
  experienceRange?: [number, number] | null;
  experienceMaxBound?: number;
  salaryRange?: [number, number] | null;
  includeUnstatedSalary?: boolean;
  targetCurrency?: string;
  sortBy?: QueueSortOption;
  targetDegreeLevel?: string | null;
  candidateIds?: string[] | null;
}

// Formats compact monetary values (e.g. 50k, 500k, 1M)
export function formatSalaryNumber(num: number): string {
  if (num >= 1000000) {
    const val = (num / 1000000).toFixed(1).replace(/\.0$/, "");
    return `${val}M`;
  }
  if (num >= 1000) {
    const val = (num / 1000).toFixed(0);
    return `${val}k`;
  }
  return num.toLocaleString();
}

// Returns verified full-time years of experience for candidate
export function getCandidateExperienceYears(item: CandidateReviewItem): number {
  return (
    item.verifiedYearsExperience ??
    computeVerifiedFullTimeYears(item.candidate.work_history?.entries ?? [])
  );
}

// Normalizes candidate salary expectation into target currency (default PKR, rate 278)
export function getCandidateNormalizedSalary(
  item: CandidateReviewItem,
  targetCurrency = "PKR"
): { min: number; max: number; isStated: boolean } {
  const norm = item.candidate.logistics?.salary_expectation?.normalized;
  if (!norm || (norm.min === null && norm.max === null)) {
    return { min: 0, max: 0, isStated: false };
  }
  const curr = norm.currency || targetCurrency;
  const rate =
    curr === "USD" && targetCurrency === "PKR"
      ? 278
      : curr === "PKR" && targetCurrency === "USD"
      ? 1 / 278
      : 1;
  const minVal = (norm.min ?? norm.max!) * rate;
  const maxVal = (norm.max ?? norm.min!) * rate;
  return {
    min: Math.round(minVal),
    max: Math.round(maxVal),
    isStated: true,
  };
}

// Determines experience range bounds across candidate items
export function calculateExperienceBounds(
  items: CandidateReviewItem[]
): { min: number; max: number; step: number } {
  let highest = 15;
  items.forEach((item) => {
    const exp = getCandidateExperienceYears(item);
    if (exp > highest) highest = Math.ceil(exp);
  });
  return {
    min: 0,
    max: Math.max(15, highest),
    step: 1,
  };
}

// Determines salary range bounds across candidate items and active job
export function calculateSalaryBounds(
  items: CandidateReviewItem[],
  targetCurrency = "PKR"
): { min: number; max: number; step: number; currency: string } {
  const isUSD = targetCurrency === "USD";
  const defaultMax = isUSD ? 250000 : 1000000;
  const defaultStep = isUSD ? 5000 : 25000;

  let highest = defaultMax;
  items.forEach((item) => {
    const { max } = getCandidateNormalizedSalary(item, targetCurrency);
    if (max > highest) highest = max;
  });

  const roundedMax = Math.ceil(highest / defaultStep) * defaultStep;
  return {
    min: 0,
    max: roundedMax,
    step: defaultStep,
    currency: targetCurrency,
  };
}


// Calculates distinct normalized cities present in candidate pool, sorted descending by count.
// Failed normalizations (raw present but normalization failed) are grouped into "Need Attention".
// Missing/omitted locations are grouped into "Unspecified".
export function getCityDistribution(
  items: CandidateReviewItem[]
): Array<{ city: string; count: number }> {
  const counts: Record<string, number> = {};

  items.forEach((item) => {
    const raw = item.candidate.identity.location?.raw?.trim();
    const normalizedCity = item.candidate.identity.location?.normalized?.city?.trim();

    let cityKey: string;
    if (normalizedCity) {
      cityKey = normalizedCity;
    } else if (raw) {
      cityKey = "Need Attention";
    } else {
      cityKey = "Unspecified";
    }

    counts[cityKey] = (counts[cityKey] || 0) + 1;
  });

  return Object.entries(counts)
    .map(([city, count]) => ({ city, count }))
    .sort((a, b) => {
      if (b.count !== a.count) return b.count - a.count;
      const isSpecialA = a.city === "Need Attention" || a.city === "Unspecified";
      const isSpecialB = b.city === "Need Attention" || b.city === "Unspecified";
      if (!isSpecialA && isSpecialB) return -1;
      if (isSpecialA && !isSpecialB) return 1;
      return a.city.localeCompare(b.city);
    });
}

// Calculates distinct normalized universities present in candidate pool for the required degree level, sorted descending by count.
// Only education entries matching the required degree level (e.g. "bachelors") are evaluated.
// Failed normalizations are grouped into "Need Attention", while omitted education/universities are grouped into "Unspecified".
export function getUniversityDistribution(
  items: CandidateReviewItem[],
  targetDegreeLevel?: string | null
): Array<{ university: string; count: number }> {
  const counts: Record<string, number> = {};
  const degreeLevel = targetDegreeLevel ?? items[0]?.targetDegreeLevel ?? "bachelors";

  items.forEach((item) => {
    const entries = item.candidate.education?.entries || [];
    const candidateUnis = new Set<string>();

    const matchingEntries = entries.filter(
      (entry) => entry.degree_level?.normalized === degreeLevel
    );

    matchingEntries.forEach((entry) => {
      const norm = entry.institution?.normalized?.trim();
      const raw = entry.institution?.raw?.trim();

      if (norm) {
        candidateUnis.add(norm);
      } else if (raw) {
        candidateUnis.add("Need Attention");
      }
    });

    if (candidateUnis.size === 0) {
      candidateUnis.add("Unspecified");
    }

    candidateUnis.forEach((uni) => {
      counts[uni] = (counts[uni] || 0) + 1;
    });
  });

  return Object.entries(counts)
    .map(([university, count]) => ({ university, count }))
    .sort((a, b) => {
      if (b.count !== a.count) return b.count - a.count;
      const isSpecialA = a.university === "Need Attention" || a.university === "Unspecified";
      const isSpecialB = b.university === "Need Attention" || b.university === "Unspecified";
      if (!isSpecialA && isSpecialB) return -1;
      if (isSpecialA && !isSpecialB) return 1;
      return a.university.localeCompare(b.university);
    });
}

// Calculates aggregate review decision metrics across the entire queue.
export function calculateReviewStats(queue: CandidateReviewItem[]): ReviewStats {
  const totalCount = queue.length;
  const decisionsMade = queue.filter((i) => i.decision !== "pending").length;
  const keptCount = queue.filter((i) => i.decision === "keep").length;
  const flaggedCount = queue.filter((i) => i.decision === "flag").length;
  const passedCount = queue.filter((i) => i.decision === "pass").length;
  const fastClearCount = queue.filter((i) => i.isAllBlockingConfirmed).length;

  return {
    totalCount,
    decisionsMade,
    keptCount,
    flaggedCount,
    passedCount,
    fastClearCount,
  };
}

// Calculates item counts for each queue filter tab.
export function calculateTabCounts(
  queue: CandidateReviewItem[],
  filteredCount?: number
): TabCounts {
  return {
    all: filteredCount !== undefined ? filteredCount : queue.length,
    fastClear: queue.filter((i) => i.isAllBlockingConfirmed).length,
    needsAttention: queue.filter(
      (i) => !i.isAllBlockingConfirmed && !i.hasContradicted
    ).length,
    contradicted: queue.filter((i) => i.hasContradicted).length,
  };
}

// Pure filter function applying query groups, normalized city, queue status tabs, experience, and salary filters
export function filterReviewQueue(
  queue: CandidateReviewItem[],
  options: QueueFilterOptions
): CandidateReviewItem[] {
  const {
    selectedGroupId = null,
    selectedCity = null,
    selectedUniversity = null,
    activeTab = "all",
    queryGroups = [],
    experienceRange = null,
    experienceMaxBound,
    salaryRange = null,
    includeUnstatedSalary = true,
    targetCurrency = "PKR",
    sortBy = "latest",
    targetDegreeLevel = null,
    candidateIds = null,
  } = options;

  const effectiveDegreeLevel = targetDegreeLevel ?? queue[0]?.targetDegreeLevel ?? "bachelors";
  const effectiveExpMaxBound = experienceRange
    ? (experienceMaxBound ?? calculateExperienceBounds(queue).max)
    : 15;

  const filtered = queue.filter((item) => {
    // 0. Explicit candidate IDs filter (e.g. Top Candidates shortlist)
    if (candidateIds && candidateIds.length > 0 && !candidateIds.includes(item.candidate.id)) {
      return false;
    }
    // 1. Group filter (active group always enforced; default group encompasses all candidates)
    if (!isDefaultGroup(selectedGroupId)) {
      const group = queryGroups.find((g) => g.id === selectedGroupId);
      if (group && !group.candidateIds.includes(item.candidate.id)) {
        return false;
      }
    }

    // 2. Location filter
    if (selectedCity !== null) {
      const candidateCity = item.candidate.identity.location?.normalized?.city?.trim();
      const rawLocation = item.candidate.identity.location?.raw?.trim();

      if (selectedCity === "Unspecified") {
        if (candidateCity || rawLocation) return false;
      } else if (selectedCity === "Need Attention") {
        if (candidateCity || !rawLocation) return false;
      } else {
        if (candidateCity !== selectedCity) return false;
      }
    }

    // 3. University filter (scoped strictly to target degree level, e.g. bachelors)
    if (selectedUniversity !== null) {
      const entries = (item.candidate.education?.entries || []).filter(
        (entry) => entry.degree_level?.normalized === effectiveDegreeLevel
      );

      if (selectedUniversity === "Unspecified") {
        const hasAnyUniversity = entries.some(
          (entry) =>
            Boolean(entry.institution?.normalized?.trim()) ||
            Boolean(entry.institution?.raw?.trim())
        );
        if (hasAnyUniversity) return false;
      } else if (selectedUniversity === "Need Attention") {
        const hasUnnormalized = entries.some(
          (entry) =>
            Boolean(entry.institution?.raw?.trim()) &&
            !entry.institution?.normalized?.trim()
        );
        if (!hasUnnormalized) return false;
      } else {
        const matchesUni = entries.some(
          (entry) => entry.institution?.normalized?.trim() === selectedUniversity
        );
        if (!matchesUni) return false;
      }
    }

    // 4. Status Tab filter
    switch (activeTab) {
      case "fast_clear":
        if (!item.isAllBlockingConfirmed) return false;
        break;
      case "needs_attention":
        if (item.isAllBlockingConfirmed || item.hasContradicted) return false;
        break;
      case "contradicted":
        if (!item.hasContradicted) return false;
        break;
      case "all":
      default:
        break;
    }

    // 5. Experience Range filter
    if (experienceRange) {
      const [filterMinExp, filterMaxExp] = experienceRange;
      const candExp = getCandidateExperienceYears(item);
      if (candExp < filterMinExp) return false;
      // When upper bound is at max bound, it functions as open-ended
      if (filterMaxExp < effectiveExpMaxBound && candExp > filterMaxExp) return false;
    }

    // 6. Salary Range filter
    if (salaryRange) {
      const [filterMinSal, filterMaxSal] = salaryRange;
      const { min: candMinSal, max: candMaxSal, isStated } = getCandidateNormalizedSalary(
        item,
        targetCurrency
      );

      if (!isStated) {
        if (!includeUnstatedSalary) {
          return false;
        }
      } else {
        // Candidate expected salary range [candMinSal, candMaxSal] must overlap with filter range [filterMinSal, filterMaxSal]
        if (candMinSal > filterMaxSal || candMaxSal < filterMinSal) {
          return false;
        }
      }
    }

    return true;
  });

  return sortCandidateReviewQueue(filtered, sortBy);
}

