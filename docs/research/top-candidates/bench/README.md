# Top Candidates Benchmark Artifacts & Runners

This directory stores the empirical benchmark outputs referenced in [`06-comparative-results.md`](/docs/research/top-candidates/06-comparative-results.md), [`06.1-citation-hydration-audit.md`](/docs/research/top-candidates/06.1-citation-hydration-audit.md), and [`06.2-top3-tournament-attention-and-bias-audit.md`](/docs/research/top-candidates/06.2-top3-tournament-attention-and-bias-audit.md).

## Benchmark Directory Map

| Directory | Runner Script | Command | Input & Output Provenance | Consuming Report |
|---|---|---|---|---|
| [`01-extraction/`](/docs/research/top-candidates/bench/01-extraction) (`n10/`, `n30/`) | [`extraction-recall-audit.ts`](/scripts/bench/extraction-recall-audit.ts) | `npm run research:exp1` | Reads `/data/datasets/nust-bscs-2025/derived/cvs`; writes claim snapshots to `/data/datasets/nust-bscs-2025/snapshots/claims`, digests to `/data/datasets/nust-bscs-2025/derived/digests`, and aggregate `summary.md` here | [`06-comparative-results.md`](/docs/research/top-candidates/06-comparative-results.md) (Sections 2, 4) |
| [`02-axes-discovery/`](/docs/research/top-candidates/bench/02-axes-discovery) (`n10/`, `n30/`) | [`discover-emergent-axes.ts`](/scripts/bench/discover-emergent-axes.ts) | `npm run research:axes` | Runs `--method mech-e` vs. `--method baseline-raw` across `--order canonical\|inside-out\|reverse` (default `--job grad-ai-swe`) | [`06-comparative-results.md`](/docs/research/top-candidates/06-comparative-results.md) (Sections 2, 3), [`06.1-citation-hydration-audit.md`](/docs/research/top-candidates/06.1-citation-hydration-audit.md) |
| [`03-ranking-tournament/`](/docs/research/top-candidates/bench/03-ranking-tournament) (`n30/`) | [`rank-top-candidates-bench.ts`](/scripts/bench/rank-top-candidates-bench.ts) | `npm run research:rank` | Benchmarks `raw-single`, `digest-single`, and `tournament` across `canonical` and `inside-out`, writing `comparative-summary.json` and per-run JSONs | [`06.2-top3-tournament-attention-and-bias-audit.md`](/docs/research/top-candidates/06.2-top3-tournament-attention-and-bias-audit.md) |

## Job Presets (`jobs.json`)

[`/scripts/bench/lib/bench.ts`](/scripts/bench/lib/bench.ts) resolves `--job <key-or-path>` from two sources:
- **Seed dataset jobs**: `grad-ai-swe` ([`grad-ai-swe/job.ts`](/src/db/seeds/datasets/grad-ai-swe/job.ts)) and `go-backend` ([`go-backend/job.ts`](/src/db/seeds/datasets/go-backend/job.ts)).
- **Research presets in [`jobs.json`](/docs/research/top-candidates/bench/jobs.json)**:
  - `ai-ml-genai` — Senior AI / ML & GenAI Engineer
  - `j1-oracle-migration` — Senior Backend Engineer (Core Database & Legacy Migration)
  - `j2-fintech-compliance` — Fintech Settlement & Compliance Backend Engineer
  - `j3-high-scale-go` — High-Scale Go Platform Engineer
  - `j4-voice-ai` — Speech & Voice AI Engineer

See [`/docs/LOCAL_SETUP.md`](/docs/LOCAL_SETUP.md) for environment requirements and [`/data/datasets/README.md`](/data/datasets/README.md) for dataset lineage.
