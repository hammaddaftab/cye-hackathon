// Mechanism E: Emergent Axis Discovery CLI Bench Script
// Discovers pool-relative emergent differentiating axes and calibrated one-by-one scoring rubrics

import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import {
  discoverEmergentAxesWithUsage,
  type PreSerializedCandidateDigest,
} from "../../src/lib/extraction/server";
import type { AiProvider } from "../../src/lib/ai";
import {
  BENCH_DIR,
  NUST_CLAIMS_DIR,
  NUST_CVS_DIR,
  NUST_DIGESTS_DIR,
  loadBenchJobSpec,
  loadDerivedDigests,
  loadRawMarkdownResumes,
  permuteCandidateOrder,
  type BenchOrderMode,
} from "./lib/bench";

type DiscoveryMethodMode = "mech-e" | "baseline-raw";

interface AxesCliOptions {
  digestsDir: string;
  claimsDir: string;
  cvsDir: string;
  outputDir: string;
  method: DiscoveryMethodMode;
  order: BenchOrderMode;
  tag?: string;
  jobKeyOrPath: string;
  useBudgeted: boolean;
  budget?: number;
  limit?: number;
  skipStage0: boolean;
  provider?: AiProvider;
  model?: string;
  timeoutMs?: number;
}

// Parses command-line arguments into structured options
function parseArgs(argv: string[]): AxesCliOptions {
  const options: AxesCliOptions = {
    digestsDir: NUST_DIGESTS_DIR,
    claimsDir: NUST_CLAIMS_DIR,
    cvsDir: NUST_CVS_DIR,
    outputDir: join(BENCH_DIR, "02-axes-discovery", "n30"),
    method: "mech-e",
    order: "canonical",
    jobKeyOrPath: "grad-ai-swe",
    useBudgeted: false,
    skipStage0: false,
  };

  for (let i = 2; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--digests-dir" && argv[i + 1]) {
      options.digestsDir = resolve(argv[++i]);
    } else if (arg === "--claims-dir" && argv[i + 1]) {
      options.claimsDir = resolve(argv[++i]);
    } else if (arg === "--cvs-dir" && argv[i + 1]) {
      options.cvsDir = resolve(argv[++i]);
    } else if (arg === "--out" && argv[i + 1]) {
      options.outputDir = resolve(argv[++i]);
    } else if (arg === "--method" && argv[i + 1]) {
      const val = argv[++i] as DiscoveryMethodMode;
      if (val === "mech-e" || val === "baseline-raw") {
        options.method = val;
      } else {
        throw new Error(`Invalid --method '${val}'. Expected: mech-e or baseline-raw`);
      }
    } else if (arg === "--job" && argv[i + 1]) {
      options.jobKeyOrPath = argv[++i];
    } else if (arg === "--order" && argv[i + 1]) {
      const ord = argv[++i] as BenchOrderMode;
      if (ord === "canonical" || ord === "inside-out" || ord === "reverse") {
        options.order = ord;
      } else {
        throw new Error(`Invalid --order '${ord}'. Expected: canonical, inside-out, or reverse`);
      }
    } else if (arg === "--tag" && argv[i + 1]) {
      options.tag = argv[++i];
    } else if (arg === "--use-budgeted") {
      options.useBudgeted = true;
    } else if (arg === "--budget" && argv[i + 1]) {
      options.budget = parseInt(argv[++i], 10);
    } else if (arg === "--limit" && argv[i + 1]) {
      options.limit = parseInt(argv[++i], 10);
    } else if (arg === "--skip-stage0") {
      options.skipStage0 = true;
    } else if (arg === "--provider" && argv[i + 1]) {
      options.provider = argv[++i] as AiProvider;
    } else if (arg === "--model" && argv[i + 1]) {
      options.model = argv[++i];
    } else if ((arg === "--timeout" || arg === "--timeout-ms") && argv[i + 1]) {
      options.timeoutMs = parseInt(argv[++i], 10);
    }
  }

  return options;
}

async function main() {
  const options = parseArgs(process.argv);
  const { jobId, job } = loadBenchJobSpec(options.jobKeyOrPath);

  console.log("================================================================================");
  console.log("         MECHANISM E: STAGE 1 EMERGENT AXIS DISCOVERY (DISCOVERY ONLY)          ");
  console.log("================================================================================");
  console.log(`Method          : ${options.method}`);
  console.log(`Order Mode      : ${options.order}${options.tag ? ` (tag: ${options.tag})` : ""}`);
  console.log(`Job Preset/ID   : ${jobId} (${job.title})`);
  if (options.method === "mech-e") {
    console.log(`Digests Dir     : ${options.digestsDir} (${options.useBudgeted ? "budgeted" : "uncapped"})`);
    console.log(`Claims Dir      : ${options.claimsDir}`);
  } else {
    console.log(`Raw CV Dir      : ${options.cvsDir}`);
  }
  console.log(`Output Directory: ${options.outputDir}`);
  if (options.limit) console.log(`Candidate Limit : ${options.limit}`);
  if (options.provider) console.log(`Provider        : ${options.provider}`);
  if (options.model) console.log(`Model           : ${options.model}`);
  if (options.budget) console.log(`Digest Budget   : ${options.budget} tokens`);
  console.log("--------------------------------------------------------------------------------\n");

  if (!existsSync(options.outputDir)) {
    mkdirSync(options.outputDir, { recursive: true });
  }

  let preSerializedDigests: PreSerializedCandidateDigest[] = [];
  if (options.method === "mech-e") {
    const loaded = loadDerivedDigests(options.digestsDir, options.claimsDir, {
      useBudgeted: options.useBudgeted,
      limit: options.limit,
    });
    preSerializedDigests = permuteCandidateOrder(loaded, options.order);
  } else {
    const loaded = loadRawMarkdownResumes(options.cvsDir, options.limit);
    preSerializedDigests = permuteCandidateOrder(loaded, options.order);
  }

  const orderedCandidateIds = preSerializedDigests.map((d) => d.candidateId);

  const discoveryRes = await discoverEmergentAxesWithUsage({
    job,
    candidates: [],
    preSerializedDigests,
    skipStage0: options.skipStage0,
    digestTokenBudget: options.budget,
    provider: options.provider,
    model: options.model,
    timeoutMs: options.timeoutMs ?? 0,
    citationStyle: options.method === "baseline-raw" ? "quote" : "pointer",
  });

  const { result, stage0, poolStats, prompt, warnings, usage, latencyMs } = discoveryRes;

  console.log(
    `Stage 0 Gatekeeper : ${
      stage0.executed
        ? `Executed (${stage0.viableCount} viable / ${stage0.knockedOutCount} knocked out of ${stage0.totalInputCandidates})`
        : `Skipped (${poolStats.contenderCount} contenders loaded)`
    }`
  );
  console.log(
    `Pool Digest Tokens : ~${poolStats.digestsTokensApprox} tokens across ${poolStats.contenderCount} contender(s)`
  );
  console.log(
    `Total Prompt Tokens: ~${poolStats.promptTokensApprox} approx${
      usage?.inputTokens != null ? ` (${usage.inputTokens} LLM in / ${usage.outputTokens} LLM out)` : ""
    } | Latency: ${latencyMs}ms\n`
  );

  console.log(`Pool Summary: ${result.pool_summary}\n`);
  console.log(`Discovered ${result.axes.length} Emergent Differentiating Axes:`);

  for (const axis of result.axes) {
    console.log(`\n  [${axis.axis_id}] ${axis.label} (${axis.category} | ${axis.estimated_pool_prevalence})`);
    console.log(`    Rationale : ${axis.rationale}`);
    console.log(`    Strong    : ${axis.strong_criteria}`);
    console.log(`    Moderate  : ${axis.moderate_criteria}`);
    console.log(
      `    Citations : ${
        axis.supporting_claims.map((c) => `[${c.candidate_id}:${c.ref_id}]`).join(", ") || "none"
      }`
    );
  }

  if (warnings.length > 0) {
    console.log("\nWarnings:");
    for (const w of warnings) {
      console.log(`  - ${w}`);
    }
  }

  const modeLabel =
    options.method === "mech-e"
      ? options.useBudgeted
        ? "exp1-budgeted"
        : "exp1"
      : "raw";
  const orderSuffix = options.order !== "canonical" ? `-${options.order}` : "";
  const tagSuffix = options.tag ? `-${options.tag}` : "";
  const runPrefix = `${modeLabel}${orderSuffix}${tagSuffix}-${jobId}`;

  // 1. Write <runPrefix>.axes.json
  const jsonPath = join(options.outputDir, `${runPrefix}.axes.json`);
  const jsonPayload = {
    job_id: jobId,
    job_title: job.title,
    method: options.method,
    order_mode: options.order,
    candidate_order: orderedCandidateIds,
    stage0,
    pool_stats: poolStats,
    pool_summary: result.pool_summary,
    axes: result.axes,
    warnings,
    usage: usage || null,
    latency_ms: latencyMs,
  };
  writeFileSync(jsonPath, JSON.stringify(jsonPayload, null, 2), "utf-8");

  // 2. Write <runPrefix>.prompt.txt
  const promptPath = join(options.outputDir, `${runPrefix}.prompt.txt`);
  writeFileSync(promptPath, prompt, "utf-8");

  // 3. Write <runPrefix>.axes.md
  const mdPath = join(options.outputDir, `${runPrefix}.axes.md`);
  const mdContent = `# Mechanism E: Emergent Axis Discovery Report (\`${runPrefix}\`)

## Run Configuration
- **Job**: ${job.title} (\`${jobId}\`)
- **Method**: \`${options.method}\`
- **Candidate Order**: \`${options.order}\` (${orderedCandidateIds.length} candidates)
- **Stage 0 Gatekeeper**: ${
    stage0.executed
      ? `Executed — **${stage0.viableCount}** viable contenders retained, **${stage0.knockedOutCount}** knocked out`
      : `Not executed (pre-filtered or custom job spec)`
  }
- **Contenders in Prompt**: ${poolStats.contenderCount}
- **Approximate Tokens**: Job Spec ~${poolStats.jobSpecTokensApprox}t | Candidate Digests ~${poolStats.digestsTokensApprox}t | Full Prompt ~${poolStats.promptTokensApprox}t
- **Provider Token Usage**: ${
    usage?.inputTokens != null
      ? `${usage.inputTokens} input / ${usage.outputTokens} output (${usage.totalTokens} total)`
      : "N/A"
  }
- **Latency**: ${latencyMs} ms

${
  stage0.knockedOutCandidates.length > 0
    ? `## Stage 0 Knockouts (Excluded Before Axis Discovery)
| Candidate ID | Name | Blocking Contradictions |
|---|---|---|
${stage0.knockedOutCandidates
  .map(
    (k) =>
      `| \`${k.candidateId}\` | ${k.candidateName} | ${k.contradictions
        .map((c) => `**${c.label}**: ${c.reasoning}`)
        .join("; ")} |`
  )
  .join("\n")}
`
    : ""
}
## Pool Summary
> ${result.pool_summary}

## Discovered Emergent Differentiating Axes (${result.axes.length})

${result.axes
  .map(
    (axis) => `### ${axis.axis_id}: ${axis.label}
- **Category**: \`${axis.category}\`
- **Estimated Pool Prevalence**: ${axis.estimated_pool_prevalence}
- **Rationale**: ${axis.rationale}
- **One-by-One Scoring Rubric**:
  - **Strong**: ${axis.strong_criteria}
  - **Moderate**: ${axis.moderate_criteria}
- **Supporting Pool Citations ($O(1)$ Hydrated)**:
${
  axis.supporting_claims.length > 0
    ? axis.supporting_claims
        .map(
          (c) =>
            `  - \`[${c.candidate_id}:${c.ref_id}]\` Digest: \`${c.digest_line || "N/A"}\`${
              c.evidence_span ? `\n    - *Verbatim Quote*: "${c.evidence_span}"` : ""
            }`
        )
        .join("\n")
    : "  - None"
}`
  )
  .join("\n\n")}
`;
  writeFileSync(mdPath, mdContent, "utf-8");

  console.log("\n--------------------------------------------------------------------------------");
  console.log(`Artifacts written to: ${options.outputDir}`);
  console.log(`  - ${runPrefix}.axes.json`);
  console.log(`  - ${runPrefix}.axes.md`);
  console.log(`  - ${runPrefix}.prompt.txt`);
  console.log("================================================================================");
}

main().catch((err) => {
  console.error("Fatal error during emergent axis discovery:", err);
  process.exit(1);
});
