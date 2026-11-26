// Shared paths, dataset loaders, and permutation helpers for research benchmark scripts

import { existsSync, readdirSync, readFileSync } from "node:fs";
import { basename, join, resolve } from "node:path";
import type { JobSpecInput, PreSerializedCandidateDigest } from "../../../src/lib/extraction/server";
import { GRAD_AI_SWE_JOB } from "../../../src/db/seeds/datasets/grad-ai-swe/job";
import { GO_BACKEND_JOB } from "../../../src/db/seeds/datasets/go-backend/job";

export type BenchOrderMode = "canonical" | "inside-out" | "reverse";

export const NUST_SOURCE_BOOKLET = resolve("data/datasets/nust-bscs-2025/source/BSCS-2025-Graduate-Booklet.pdf");
export const NUST_CVS_DIR = resolve("data/datasets/nust-bscs-2025/derived/cvs");
export const NUST_CLAIMS_DIR = resolve("data/datasets/nust-bscs-2025/snapshots/claims");
export const NUST_DIGESTS_DIR = resolve("data/datasets/nust-bscs-2025/derived/digests");
export const BENCH_DIR = resolve("docs/research/top-candidates/bench");
export const BENCH_JOBS_PATH = resolve("docs/research/top-candidates/bench/jobs.json");

// Resolves a JobSpecInput from seed datasets, bench/jobs.json, or a custom JSON file path
export function loadBenchJobSpec(jobKeyOrPath: string): { jobId: string; job: JobSpecInput } {
  if (jobKeyOrPath === "grad-ai-swe") {
    return { jobId: "grad-ai-swe", job: GRAD_AI_SWE_JOB };
  }
  if (jobKeyOrPath === "go-backend") {
    return { jobId: "go-backend", job: GO_BACKEND_JOB };
  }

  let catalog: Record<string, JobSpecInput> = {};
  if (existsSync(BENCH_JOBS_PATH)) {
    catalog = JSON.parse(readFileSync(BENCH_JOBS_PATH, "utf-8")) as Record<string, JobSpecInput>;
    if (catalog[jobKeyOrPath]) {
      return { jobId: jobKeyOrPath, job: catalog[jobKeyOrPath] };
    }
  }

  const candidatePath = resolve(jobKeyOrPath);
  if (existsSync(candidatePath)) {
    const raw = JSON.parse(readFileSync(candidatePath, "utf-8")) as JobSpecInput;
    const jobId = raw.id || basename(candidatePath, ".json");
    return { jobId, job: raw };
  }

  const available = ["grad-ai-swe", "go-backend", ...Object.keys(catalog)];
  throw new Error(
    `Unknown --job preset or missing file '${jobKeyOrPath}'. Available presets: ${available.join(", ")}`
  );
}

// Loads derived digest files from digestsDir and companion .claims.json quote maps from claimsDir
export function loadDerivedDigests(
  digestsDir: string,
  claimsDir: string,
  options?: { useBudgeted?: boolean; limit?: number }
): PreSerializedCandidateDigest[] {
  if (!existsSync(digestsDir)) return [];

  const useBudgeted = Boolean(options?.useBudgeted);
  const suffix = useBudgeted ? ".digest.budget.txt" : ".digest.txt";
  const allFiles = readdirSync(digestsDir).sort();

  const digestFiles = allFiles.filter((f) => {
    if (useBudgeted) {
      return f.endsWith(".digest.budget.txt");
    }
    return f.endsWith(".digest.txt") && !f.endsWith(".digest.budget.txt");
  });

  const selected = options?.limit ? digestFiles.slice(0, options.limit) : digestFiles;
  const loaded: PreSerializedCandidateDigest[] = [];

  for (const file of selected) {
    const candidateId = file.slice(0, -suffix.length);
    const digestText = readFileSync(join(digestsDir, file), "utf-8").trim();
    if (!digestText) continue;

    // Load companion <candidateId>.claims.json if present for O(1) verbatim quote hydration
    const claimsPath = join(claimsDir, `${candidateId}.claims.json`);
    const evidenceSpanByRefId: Record<string, string> = {};

    if (existsSync(claimsPath)) {
      try {
        const claimsData = JSON.parse(readFileSync(claimsPath, "utf-8")) as {
          role_claims?: Array<{ claim_id: string; evidence_span?: string }>;
          notable_signals?: Array<{ signal_id: string; evidence_span?: string }>;
        };
        for (const c of claimsData.role_claims || []) {
          if (c.claim_id && c.evidence_span) {
            evidenceSpanByRefId[c.claim_id] = c.evidence_span;
          }
        }
        for (const s of claimsData.notable_signals || []) {
          if (s.signal_id && s.evidence_span) {
            evidenceSpanByRefId[s.signal_id] = s.evidence_span;
          }
        }
      } catch {
        // Ignore malformed claims JSON
      }
    }

    loaded.push({
      candidateId,
      digestText,
      evidenceSpanByRefId,
    });
  }

  return loaded;
}

// Loads raw markdown resumes as PreSerializedCandidateDigest entries for baseline-raw comparison
export function loadRawMarkdownResumes(
  cvsDir: string,
  limit?: number
): PreSerializedCandidateDigest[] {
  if (!existsSync(cvsDir)) return [];

  const mdFiles = readdirSync(cvsDir)
    .filter((f) => f.endsWith(".md") && f.toLowerCase() !== "readme.md")
    .sort();

  const selected = limit ? mdFiles.slice(0, limit) : mdFiles;
  const loaded: PreSerializedCandidateDigest[] = [];

  for (const file of selected) {
    const candidateId = file.slice(0, -3);
    const rawMd = readFileSync(join(cvsDir, file), "utf-8").trim();
    if (!rawMd) continue;

    loaded.push({
      candidateId,
      digestText: `[${candidateId}]\n${rawMd}`,
    });
  }

  return loaded;
}

// Loads raw markdown resumes keyed by candidateId for Stage 3 full-CV evaluation
export function loadRawResumesMap(cvsDir: string): Record<string, string> {
  if (!existsSync(cvsDir)) return {};

  const mdFiles = readdirSync(cvsDir)
    .filter((f) => f.endsWith(".md") && f.toLowerCase() !== "readme.md")
    .sort();
  const map: Record<string, string> = {};
  for (const file of mdFiles) {
    const candidateId = file.slice(0, -3);
    map[candidateId] = readFileSync(join(cvsDir, file), "utf-8").trim();
  }
  return map;
}

// Applies deterministic candidate permutation for positional bias experiments
// For N=30 with 'inside-out': splits [8 left, 7 mid-left, 7 mid-right, 8 right] -> [midLeft, leftEdge, rightEdge, midRight]
export function permuteCandidateOrder<T>(items: T[], order: BenchOrderMode): T[] {
  if (order === "canonical" || items.length < 4) {
    return [...items];
  }
  if (order === "reverse") {
    return [...items].reverse();
  }
  const n = items.length;
  const leftCount = n === 30 ? 8 : Math.round((n * 8) / 30);
  const rightCount = n === 30 ? 8 : Math.round((n * 8) / 30);
  const remaining = n - leftCount - rightCount;
  const midLeftCount = Math.floor(remaining / 2);

  const leftEdge = items.slice(0, leftCount);
  const midLeft = items.slice(leftCount, leftCount + midLeftCount);
  const midRight = items.slice(leftCount + midLeftCount, n - rightCount);
  const rightEdge = items.slice(n - rightCount);

  return [...midLeft, ...leftEdge, ...rightEdge, ...midRight];
}
