// Mechanism E: Stage 2 & Stage 3 Comparative Top-Candidates Ranking Benchmark Script
// Evaluates Single-Pass Raw CVs, Single-Pass Digests, and Mechanism E Halving + Finalist Tournament
// across canonical (1..30) and inside-out ([9..15, 1..8, 23..30, 16..22]) permutations

import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { generateObject } from "ai";
import { z } from "zod";
import { getLanguageModel } from "../../src/lib/ai/server";
import type { AiProvider } from "../../src/lib/ai";
import type { EmergentAxesExtraction, EmergentAxis } from "../../src/entities/extraction/matching/emergentAxes";
import {
  formatJobSpecForDiscovery,
  rankTopCandidatesWithUsage,
  approxTokens,
  type PreSerializedCandidateDigest,
} from "../../src/lib/extraction/server";
import { GRAD_AI_SWE_JOB } from "../../src/db/seeds/datasets/grad-ai-swe/job";
import {
  BENCH_DIR,
  NUST_CLAIMS_DIR,
  NUST_CVS_DIR,
  NUST_DIGESTS_DIR,
  loadDerivedDigests,
  loadRawResumesMap,
  permuteCandidateOrder,
} from "./lib/bench";

type BenchMode = "all" | "raw-single" | "digest-single" | "tournament";
type OrderMode = "canonical" | "inside-out" | "both";

interface BenchCliOptions {
  digestsDir: string;
  claimsDir: string;
  rawCvsDir: string;
  axesDir: string;
  outputDir: string;
  mode: BenchMode;
  order: OrderMode;
  concurrency: number;
  seed: number;
  provider?: AiProvider;
  model?: string;
}

// Schema for Single-Pass Top-8 / Top-3 baseline evaluations
const SinglePassRankingSchema = z.object({
  pool_assessment: z
    .string()
    .describe("Concise overview of how the 30 candidates were differentiated for this role."),
  top_8_rankings: z
    .array(
      z.object({
        rank: z.number().int().min(1).max(8).describe("Rank from 1 (best) to 8."),
        candidate_id: z.string().describe("Exact candidate_id from the prompt header."),
        confidence: z.enum(["high", "moderate", "low"]).describe("Confidence in this rank placement."),
        headline_rationale: z
          .string()
          .describe("Why this candidate placed at this rank relative to peers."),
        supporting_evidence: z
          .array(z.string())
          .min(1)
          .max(4)
          .describe("Claim pointers (e.g. c1, s1) or short verbatim quotes from the candidate entry."),
      })
    )
    .min(8)
    .max(8)
    .describe("Ordered list of the Top 8 candidates (ranks 1 through 8), with the Top 3 at ranks 1, 2, 3."),
});

type SinglePassRankingOutput = z.infer<typeof SinglePassRankingSchema>;

// Normalizes candidate ID strings
function cleanCandidateId(raw: string): string {
  return raw.trim().replace(/^\[|\]$/g, "");
}

// Parses CLI flags
function parseArgs(argv: string[]): BenchCliOptions {
  const options: BenchCliOptions = {
    digestsDir: NUST_DIGESTS_DIR,
    claimsDir: NUST_CLAIMS_DIR,
    rawCvsDir: NUST_CVS_DIR,
    axesDir: join(BENCH_DIR, "02-axes-discovery", "n30"),
    outputDir: join(BENCH_DIR, "03-ranking-tournament", "n30"),
    mode: "all",
    order: "both",
    concurrency: 8,
    seed: 42,
  };

  for (let i = 2; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--mode" && argv[i + 1]) {
      options.mode = argv[++i] as BenchMode;
    } else if (arg === "--order" && argv[i + 1]) {
      options.order = argv[++i] as OrderMode;
    } else if (arg === "--digests-dir" && argv[i + 1]) {
      options.digestsDir = resolve(argv[++i]);
    } else if (arg === "--claims-dir" && argv[i + 1]) {
      options.claimsDir = resolve(argv[++i]);
    } else if (arg === "--out" && argv[i + 1]) {
      options.outputDir = resolve(argv[++i]);
    } else if (arg === "--concurrency" && argv[i + 1]) {
      options.concurrency = parseInt(argv[++i], 10);
    } else if (arg === "--seed" && argv[i + 1]) {
      options.seed = parseInt(argv[++i], 10);
    } else if (arg === "--provider" && argv[i + 1]) {
      options.provider = argv[++i] as AiProvider;
    } else if (arg === "--model" && argv[i + 1]) {
      options.model = argv[++i];
    }
  }

  return options;
}

// Loads pre-discovered Stage 1 emergent axes from 02-axes-discovery/n30
function loadSavedAxes(axesDir: string, prefix: string): EmergentAxesExtraction {
  const filePath = join(axesDir, `${prefix}.axes.json`);
  const raw = JSON.parse(readFileSync(filePath, "utf-8")) as {
    pool_summary: string;
    axes: EmergentAxis[];
  };
  return {
    pool_summary: raw.pool_summary,
    axes: raw.axes,
  };
}

// Builds prompt for Baseline A: Single-Pass Raw CVs (all 30 full resumes in one prompt)
function buildRawSinglePassPrompt(
  jobSpecText: string,
  orderedCandidateIds: string[],
  rawResumesById: Record<string, string>
): string {
  const poolText = orderedCandidateIds
    .map((cid) => `[${cid}]\n${rawResumesById[cid] || ""}`)
    .join("\n\n----------------------------------------\n\n");

  return `You are a Principal Technical Recruiter and Staff Engineering Hiring Bar-Raiser.
You are given a target Job Specification and the full raw resumes of ${orderedCandidateIds.length} candidates in a single pass.

### Task: Single-Pass Top 8 & Top 3 Candidate Selection
Evaluate all ${orderedCandidateIds.length} candidates holistically against the Job Specification and select the Top 8 finalists in strict rank order (1 = strongest overall, 8 = 8th strongest), where ranks 1, 2, and 3 represent your final Top 3 hires.

### Evaluation Rules
1. Distinguish genuine hands-on ownership (built, architected, authored, deployed) from peripheral exposure or assisted team tasks.
2. Weigh concrete technical depth, peer-reviewed research, quantified model or product outcomes, and selective engineering environments.
3. Evaluate every candidate regardless of whether they appear at the beginning, middle, or end of the prompt.
4. Use the exact candidate_id string (e.g. "cand_01_muhammad_khizer_tariq") without brackets.

### Target Job Specification
${jobSpecText}

### Full Raw Candidate Resumes (${orderedCandidateIds.length} Candidates)
${poolText}`;
}

// Builds prompt for Baseline B: Single-Pass All-30 Digests + Emergent Axes in one prompt
function buildDigestSinglePassPrompt(
  jobSpecText: string,
  axes: EmergentAxis[],
  orderedDigests: PreSerializedCandidateDigest[]
): string {
  const axesBlock = axes
    .map(
      (a) =>
        `- [${a.axis_id}] ${a.label} (${a.category}): ${a.rationale}\n  * Strong: ${a.strong_criteria}\n  * Moderate: ${a.moderate_criteria}`
    )
    .join("\n");

  const digestsBlock = orderedDigests.map((d) => d.digestText).join("\n\n");

  return `You are a Principal Technical Recruiter and Staff Engineering Hiring Bar-Raiser.
You are given a target Job Specification, the Discovered Pool-Relative Emergent Axes, and the structured pointer digests of all ${orderedDigests.length} candidates in a single pass.

### Task: Single-Pass Top 8 & Top 3 Candidate Selection Over All 30 Digests
Evaluate all ${orderedDigests.length} candidate digests against the Job Specification and the Emergent Differentiating Axes, and return the Top 8 finalists in strict rank order (1 = strongest overall, 8 = 8th strongest), where ranks 1, 2, and 3 represent your final Top 3 hires.

### Evaluation Rules
1. Respect syntactic ownership tiers: [cN:action] and [sN:action] indicate direct candidate ownership; [cN:peripheral] and [sN:peripheral] indicate assisted or team-level exposure and must not be treated as primary ownership.
2. Also reward extraordinary "outside-the-axes" standout achievements if present.
3. Evaluate every candidate regardless of whether they appear at the beginning, middle, or end of the prompt.
4. Use the exact candidate_id string (e.g. "cand_01_muhammad_khizer_tariq") without brackets.

### Target Job Specification
${jobSpecText}

### Discovered Emergent Differentiating Axes
${axesBlock}

### Candidate Pointer Digests (${orderedDigests.length} Candidates)
${digestsBlock}`;
}

// Executes a single-pass baseline run and saves JSON artifact
async function runSinglePassBaseline(params: {
  runId: string;
  method: "raw-single-pass" | "digest-single-pass";
  orderMode: "canonical" | "inside-out";
  orderedCandidateIds: string[];
  prompt: string;
  poolTokensApprox: number;
  outputDir: string;
  provider?: AiProvider;
  model?: string;
}) {
  const { runId, method, orderMode, orderedCandidateIds, prompt, poolTokensApprox, outputDir, provider, model } =
    params;
  const languageModel = getLanguageModel({ provider, model });
  const start = performance.now();

  console.log(`[${runId}] Running ${method} (${orderMode}, ${orderedCandidateIds.length} candidates)...`);
  const res = await generateObject({
    model: languageModel,
    schema: SinglePassRankingSchema,
    prompt,
  });
  const latencyMs = Math.round(performance.now() - start);

  // Normalize candidate IDs and record position in the input prompt (1..30)
  const normalizedRankings = res.object.top_8_rankings.map((r, i) => {
    const cid = cleanCandidateId(r.candidate_id);
    const promptPosition = orderedCandidateIds.indexOf(cid) + 1;
    const isOuter16Canonical =
      cid.startsWith("cand_01") ||
      cid.startsWith("cand_02") ||
      cid.startsWith("cand_03") ||
      cid.startsWith("cand_04") ||
      cid.startsWith("cand_05") ||
      cid.startsWith("cand_06") ||
      cid.startsWith("cand_07") ||
      cid.startsWith("cand_08") ||
      cid.startsWith("cand_23") ||
      cid.startsWith("cand_24") ||
      cid.startsWith("cand_25") ||
      cid.startsWith("cand_26") ||
      cid.startsWith("cand_27") ||
      cid.startsWith("cand_28") ||
      cid.startsWith("cand_29") ||
      cid.startsWith("cand_30");

    return {
      rank: r.rank || i + 1,
      candidate_id: cid,
      prompt_position_1_to_30: promptPosition,
      prompt_zone:
        promptPosition <= 8 || promptPosition >= 23 ? "outer_edge (1..8 or 23..30)" : "middle_buried (9..22)",
      cohort: isOuter16Canonical ? "outer_16_cohort" : "middle_14_cohort",
      confidence: r.confidence,
      headline_rationale: r.headline_rationale,
      supporting_evidence: r.supporting_evidence,
    };
  });

  const payload = {
    run_id: runId,
    method,
    order_mode: orderMode,
    candidate_count: orderedCandidateIds.length,
    candidate_order: orderedCandidateIds,
    pool_tokens_approx: poolTokensApprox,
    prompt_tokens_approx: approxTokens(prompt),
    usage: res.usage || null,
    latency_ms: latencyMs,
    pool_assessment: res.object.pool_assessment,
    top_3_candidate_ids: normalizedRankings.slice(0, 3).map((r) => r.candidate_id),
    top_5_candidate_ids: normalizedRankings.slice(0, 5).map((r) => r.candidate_id),
    top_8_rankings: normalizedRankings,
  };

  const outPath = join(outputDir, `${runId}.json`);
  writeFileSync(outPath, JSON.stringify(payload, null, 2), "utf-8");
  console.log(
    `[${runId}] Completed in ${latencyMs}ms | Top 3: ${payload.top_3_candidate_ids.join(", ")}`
  );
  return payload;
}

// Executes the Mechanism E Stage 2 + Stage 3 Tournament and saves JSON artifact
async function runTournamentBench(params: {
  runId: string;
  orderMode: "canonical" | "inside-out";
  orderedDigests: PreSerializedCandidateDigest[];
  rawResumesById: Record<string, string>;
  emergentAxesResult: EmergentAxesExtraction;
  outputDir: string;
  concurrency: number;
  seed: number;
  provider?: AiProvider;
  model?: string;
}) {
  const {
    runId,
    orderMode,
    orderedDigests,
    rawResumesById,
    emergentAxesResult,
    outputDir,
    concurrency,
    seed,
    provider,
    model,
  } = params;

  console.log(
    `[${runId}] Running Mechanism E Stage 2 Halving + Stage 3 Tournament (${orderMode}, seed=${seed})...`
  );

  const res = await rankTopCandidatesWithUsage({
    job: GRAD_AI_SWE_JOB,
    preSerializedDigests: orderedDigests,
    rawTextByCandidateId: rawResumesById,
    emergentAxesResult,
    skipStage0: true,
    concurrencyLimit: concurrency,
    seed,
    provider,
    model,
  });

  // Compute Stage 2 Forward vs Reverse bias telemetry stats
  let totalStage2Evaluations = 0;
  let totalAbsRankDelta = 0;
  let nonZeroDeltaCount = 0;
  let maxRankDelta = 0;
  let boundaryFlipPreventedCount = 0;

  for (const round of res.ranking.telemetry.stage2_rounds) {
    for (const group of round.groups) {
      const keepCount = group.survivors.length;
      for (const ev of group.evaluations) {
        totalStage2Evaluations++;
        const delta = Math.abs(ev.forward_rank - ev.reverse_rank);
        totalAbsRankDelta += delta;
        if (delta > 0) nonZeroDeltaCount++;
        if (delta > maxRankDelta) maxRankDelta = delta;

        const forwardSurvived = ev.forward_rank <= keepCount;
        const reverseSurvived = ev.reverse_rank <= keepCount;
        if (forwardSurvived !== reverseSurvived) {
          boundaryFlipPreventedCount++;
        }
      }
    }
  }

  // Compute Stage 3A Latin-Square permutation rank variance stats
  const latinSquareStats = res.ranking.telemetry.stage3_finalist_ids.map((cid) => {
    const ranks = res.ranking.telemetry.stage3_latin_square_orderings.map((perm) => {
      const found = perm.rankings.find((r) => r.candidate_id === cid);
      return found ? found.rank : 8;
    });
    const minRank = Math.min(...ranks);
    const maxRank = Math.max(...ranks);
    const avgRank = ranks.reduce((a, b) => a + b, 0) / ranks.length;
    return {
      candidate_id: cid,
      ranks_across_4_permutations: ranks,
      min_rank: minRank,
      max_rank: maxRank,
      rank_spread: maxRank - minRank,
      avg_rank: Math.round(avgRank * 100) / 100,
    };
  });

  // Compute Stage 3B Pairwise directional agreement stats
  const matchups = res.ranking.telemetry.stage3_pairwise_matchups;
  const orderConsistentMatchups = matchups.filter((m) => m.resolved_outcome !== "tie").length;
  const orderFlipTies = matchups.filter((m) => m.resolved_outcome === "tie").length;

  // Compute citation hydration accuracy on resolved top candidates
  let totalCitations = 0;
  let hydratedCitations = 0;
  for (const tc of res.ranking.top_candidates) {
    for (const sc of tc.supporting_claims) {
      totalCitations++;
      if (sc.digest_line || sc.evidence_span) {
        hydratedCitations++;
      }
    }
  }

  const payload = {
    run_id: runId,
    method: "mech-e-tournament",
    order_mode: orderMode,
    seed,
    candidate_order: orderedDigests.map((d) => d.candidateId),
    usage: res.usage || null,
    total_latency_ms: res.totalLatencyMs,
    warnings: res.warnings,
    top3_status: res.ranking.top3_status,
    summary: res.ranking.summary,
    top_candidates: res.ranking.top_candidates,
    top_3_candidate_ids: res.ranking.top_candidates.slice(0, 3).map((c) => c.candidate_id),
    resolved_top_candidate_ids: res.ranking.top_candidates.map((c) => c.candidate_id),
    stage3_top5_candidate_ids: res.ranking.telemetry.stage3_top5_candidate_ids,
    stage3_finalist_ids: res.ranking.telemetry.stage3_finalist_ids,
    bias_and_attention_metrics: {
      stage2_total_evaluations: totalStage2Evaluations,
      stage2_non_zero_order_deltas: nonZeroDeltaCount,
      stage2_mean_abs_rank_delta:
        Math.round((totalAbsRankDelta / Math.max(1, totalStage2Evaluations)) * 100) / 100,
      stage2_max_rank_delta: maxRankDelta,
      stage2_boundary_disagreements_caught: boundaryFlipPreventedCount,
      stage3a_latin_square_stats: latinSquareStats,
      stage3b_total_pairs: matchups.length,
      stage3b_order_consistent_wins: orderConsistentMatchups,
      stage3b_positional_flip_ties: orderFlipTies,
      stage3c_total_citations: totalCitations,
      stage3c_hydrated_citations: hydratedCitations,
    },
    telemetry: res.ranking.telemetry,
  };

  const outPath = join(outputDir, `${runId}.json`);
  writeFileSync(outPath, JSON.stringify(payload, null, 2), "utf-8");
  console.log(
    `[${runId}] Completed in ${res.totalLatencyMs}ms | Status: ${res.ranking.top3_status} | Winners: ${payload.resolved_top_candidate_ids.join(", ")}`
  );
  return payload;
}

// Computes Jaccard overlap and set intersection between two arrays
function computeOverlap(listA: string[], listB: string[]) {
  const setA = new Set(listA);
  const setB = new Set(listB);
  const intersection = [...setA].filter((x) => setB.has(x));
  const union = new Set([...listA, ...listB]);
  return {
    intersection,
    intersectionCount: intersection.length,
    exactCountRatio: `${intersection.length}/${Math.max(setA.size, setB.size)}`,
    jaccard: Math.round((intersection.length / Math.max(1, union.size)) * 1000) / 10,
  };
}

async function main() {
  const options = parseArgs(process.argv);
  if (!existsSync(options.outputDir)) {
    mkdirSync(options.outputDir, { recursive: true });
  }

  const canonicalDigests = loadDerivedDigests(options.digestsDir, options.claimsDir, { useBudgeted: true });
  const insideOutDigests = permuteCandidateOrder(canonicalDigests, "inside-out");
  const rawResumesById = loadRawResumesMap(options.rawCvsDir);
  const jobSpecText = formatJobSpecForDiscovery(GRAD_AI_SWE_JOB);

  const rawPoolTokensApprox = approxTokens(Object.values(rawResumesById).join("\n\n"));
  const digestPoolTokensApprox = approxTokens(canonicalDigests.map((d) => d.digestText).join("\n\n"));

  const canonicalAxes = loadSavedAxes(options.axesDir, "exp1-budgeted-grad-ai-swe");
  const insideOutAxes = loadSavedAxes(options.axesDir, "exp1-budgeted-inside-out-grad-ai-swe");

  const canonicalIds = canonicalDigests.map((d) => d.candidateId);
  const insideOutIds = insideOutDigests.map((d) => d.candidateId);

  const runCanonical = options.order === "canonical" || options.order === "both";
  const runInsideOut = options.order === "inside-out" || options.order === "both";

  const results: Record<string, unknown> = {};

  // 1. Run Single-Pass Raw CV Baselines
  if (options.mode === "all" || options.mode === "raw-single") {
    const rawTasks: Promise<unknown>[] = [];
    if (runCanonical) {
      const prompt = buildRawSinglePassPrompt(jobSpecText, canonicalIds, rawResumesById);
      rawTasks.push(
        runSinglePassBaseline({
          runId: "raw-single-pass-canonical",
          method: "raw-single-pass",
          orderMode: "canonical",
          orderedCandidateIds: canonicalIds,
          prompt,
          poolTokensApprox: rawPoolTokensApprox,
          outputDir: options.outputDir,
          provider: options.provider,
          model: options.model,
        }).then((r) => {
          results["raw_canonical"] = r;
        })
      );
    }
    if (runInsideOut) {
      const prompt = buildRawSinglePassPrompt(jobSpecText, insideOutIds, rawResumesById);
      rawTasks.push(
        runSinglePassBaseline({
          runId: "raw-single-pass-inside-out",
          method: "raw-single-pass",
          orderMode: "inside-out",
          orderedCandidateIds: insideOutIds,
          prompt,
          poolTokensApprox: rawPoolTokensApprox,
          outputDir: options.outputDir,
          provider: options.provider,
          model: options.model,
        }).then((r) => {
          results["raw_inside_out"] = r;
        })
      );
    }
    await Promise.all(rawTasks);
  }

  // 2. Run Single-Pass All-30 Digests + Axes Baselines
  if (options.mode === "all" || options.mode === "digest-single") {
    const digestTasks: Promise<unknown>[] = [];
    if (runCanonical) {
      const prompt = buildDigestSinglePassPrompt(jobSpecText, canonicalAxes.axes, canonicalDigests);
      digestTasks.push(
        runSinglePassBaseline({
          runId: "digest-single-pass-canonical",
          method: "digest-single-pass",
          orderMode: "canonical",
          orderedCandidateIds: canonicalIds,
          prompt,
          poolTokensApprox: digestPoolTokensApprox,
          outputDir: options.outputDir,
          provider: options.provider,
          model: options.model,
        }).then((r) => {
          results["digest_canonical"] = r;
        })
      );
    }
    if (runInsideOut) {
      const prompt = buildDigestSinglePassPrompt(jobSpecText, insideOutAxes.axes, insideOutDigests);
      digestTasks.push(
        runSinglePassBaseline({
          runId: "digest-single-pass-inside-out",
          method: "digest-single-pass",
          orderMode: "inside-out",
          orderedCandidateIds: insideOutIds,
          prompt,
          poolTokensApprox: digestPoolTokensApprox,
          outputDir: options.outputDir,
          provider: options.provider,
          model: options.model,
        }).then((r) => {
          results["digest_inside_out"] = r;
        })
      );
    }
    await Promise.all(digestTasks);
  }

  // 3. Run Mechanism E Stage 2 Halving + Stage 3 Finalist Tournament
  if (options.mode === "all" || options.mode === "tournament") {
    if (runCanonical) {
      results["tournament_canonical"] = await runTournamentBench({
        runId: "mech-e-tournament-canonical",
        orderMode: "canonical",
        orderedDigests: canonicalDigests,
        rawResumesById,
        emergentAxesResult: canonicalAxes,
        outputDir: options.outputDir,
        concurrency: options.concurrency,
        seed: options.seed,
        provider: options.provider,
        model: options.model,
      });
    }
    if (runInsideOut) {
      results["tournament_inside_out"] = await runTournamentBench({
        runId: "mech-e-tournament-inside-out",
        orderMode: "inside-out",
        orderedDigests: insideOutDigests,
        rawResumesById,
        emergentAxesResult: insideOutAxes,
        outputDir: options.outputDir,
        concurrency: options.concurrency,
        seed: options.seed,
        provider: options.provider,
        model: options.model,
      });
    }
  }

  // Write consolidated comparative summary JSON if all runs exist on disk
  const summaryPath = join(options.outputDir, "comparative-summary.json");
  const loadIfExists = (name: string) => {
    const p = join(options.outputDir, `${name}.json`);
    return existsSync(p) ? JSON.parse(readFileSync(p, "utf-8")) : null;
  };

  const rawCan = loadIfExists("raw-single-pass-canonical");
  const rawIns = loadIfExists("raw-single-pass-inside-out");
  const digCan = loadIfExists("digest-single-pass-canonical");
  const digIns = loadIfExists("digest-single-pass-inside-out");
  const tourCan = loadIfExists("mech-e-tournament-canonical");
  const tourIns = loadIfExists("mech-e-tournament-inside-out");

  const summaryPayload = {
    generated_at: new Date().toISOString(),
    comparisons: {
      raw_single_pass:
        rawCan && rawIns
          ? {
              canonical_top3: rawCan.top_3_candidate_ids,
              inside_out_top3: rawIns.top_3_candidate_ids,
              top3_overlap: computeOverlap(rawCan.top_3_candidate_ids, rawIns.top_3_candidate_ids),
              canonical_top8: rawCan.top_8_rankings.map((r: { candidate_id: string }) => r.candidate_id),
              inside_out_top8: rawIns.top_8_rankings.map((r: { candidate_id: string }) => r.candidate_id),
              top8_overlap: computeOverlap(
                rawCan.top_8_rankings.map((r: { candidate_id: string }) => r.candidate_id),
                rawIns.top_8_rankings.map((r: { candidate_id: string }) => r.candidate_id)
              ),
            }
          : null,
      digest_single_pass:
        digCan && digIns
          ? {
              canonical_top3: digCan.top_3_candidate_ids,
              inside_out_top3: digIns.top_3_candidate_ids,
              top3_overlap: computeOverlap(digCan.top_3_candidate_ids, digIns.top_3_candidate_ids),
              canonical_top8: digCan.top_8_rankings.map((r: { candidate_id: string }) => r.candidate_id),
              inside_out_top8: digIns.top_8_rankings.map((r: { candidate_id: string }) => r.candidate_id),
              top8_overlap: computeOverlap(
                digCan.top_8_rankings.map((r: { candidate_id: string }) => r.candidate_id),
                digIns.top_8_rankings.map((r: { candidate_id: string }) => r.candidate_id)
              ),
            }
          : null,
      mech_e_tournament:
        tourCan && tourIns
          ? {
              canonical_status: tourCan.top3_status,
              inside_out_status: tourIns.top3_status,
              canonical_top3: tourCan.top_3_candidate_ids,
              inside_out_top3: tourIns.top_3_candidate_ids,
              canonical_resolved_top: tourCan.resolved_top_candidate_ids,
              inside_out_resolved_top: tourIns.resolved_top_candidate_ids,
              top3_overlap: computeOverlap(tourCan.top_3_candidate_ids, tourIns.top_3_candidate_ids),
              resolved_top_overlap: computeOverlap(
                tourCan.resolved_top_candidate_ids,
                tourIns.resolved_top_candidate_ids
              ),
              canonical_top5: tourCan.stage3_top5_candidate_ids,
              inside_out_top5: tourIns.stage3_top5_candidate_ids,
              top5_overlap: computeOverlap(
                tourCan.stage3_top5_candidate_ids,
                tourIns.stage3_top5_candidate_ids
              ),
              canonical_finalists8: tourCan.stage3_finalist_ids,
              inside_out_finalists8: tourIns.stage3_finalist_ids,
              finalists8_overlap: computeOverlap(
                tourCan.stage3_finalist_ids,
                tourIns.stage3_finalist_ids
              ),
            }
          : null,
    },
  };

  writeFileSync(summaryPath, JSON.stringify(summaryPayload, null, 2), "utf-8");
  console.log(`\nConsolidated summary written to: ${summaryPath}`);
}

main().catch((err) => {
  console.error("Fatal error in rank-top-candidates-bench:", err);
  process.exit(1);
});
