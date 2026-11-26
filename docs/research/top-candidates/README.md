# Top Candidates Research Track

This directory documents the design evolution, specification, validation protocol, and N=30 empirical benchmarks for Hireflow's **Top Candidates** emergent ranking architecture (**Mechanism E**).

## Reading Order

### Phase 1 — Design Evolution & Critiques (Historical)
1. [`01-mechanisms-a-and-b-critique.md`](/docs/research/top-candidates/01-mechanisms-a-and-b-critique.md) — Why fixed ingestion calibre tags (Mechanism A) and pool-vocabulary AST compilers (Mechanism B) fail on open-world emergent excellence.
2. [`02-mechanism-c-critique.md`](/docs/research/top-candidates/02-mechanism-c-critique.md) — Why a 60-token single-pass micro-digest drops non-skill leadership/spikes and degrades under single-pass attention.
3. [`03-mechanism-d-critique.md`](/docs/research/top-candidates/03-mechanism-d-critique.md) — Why the two-stage query funnel succeeds, while 100-token free-text prose capsules drop 70–80% of facts and launder `syntactic_tier`.

### Phase 2 — Specification & Validation Protocol
4. [`04-mechanism-e-pointer-aspect-spec.md`](/docs/research/top-candidates/04-mechanism-e-pointer-aspect-spec.md) — Mechanism E specification: propositional de-noising (`role_claims` + `notable_signals`), deterministic TypeScript digest serialization, Stage 1 emergent axis discovery, Stage 2 reshuffled 4-of-8 halving, and Stage 3 full-CV finale with $O(1)$ quote hydration.
5. [`05-test-bench.md`](/docs/research/top-candidates/05-test-bench.md) — Experimental protocol mapping open questions (fact budget, positional bias, citation grounding, multi-job held-out transfer) to concrete experiments.

### Phase 3 — Empirical Benchmarks & Audits (Current Evidence)
6. [`06-comparative-results.md`](/docs/research/top-candidates/06-comparative-results.md) — Headline N=10 and N=30 comparative report (`nust-bscs-2025` against `grad-ai-swe`) comparing Full Raw CVs, Single-Pass Digests, and Mechanism E.
7. [`06.1-citation-hydration-audit.md`](/docs/research/top-candidates/06.1-citation-hydration-audit.md) — Sub-report auditing Stage 1 $O(1)$ structured pointer hydration vs. raw free-text quote citations across `canonical` and `inside-out` permutations.
8. [`06.2-top3-tournament-attention-and-bias-audit.md`](/docs/research/top-candidates/06.2-top3-tournament-attention-and-bias-audit.md) — Sub-report auditing Stage 2/3 tournament attention stability and positional bias cancellation vs. `raw-single-pass` and `digest-single-pass`.

## Headline N=30 Results (`nust-bscs-2025` / `grad-ai-swe`)

| Dimension | Measured Result | Source |
|---|---|---|
| **Context Compression** | **5.00x smaller** (`19,957` raw tokens -> `3,989` digest tokens); **2.76x cheaper** Stage 1 total API tokens | [`06-comparative-results.md`](/docs/research/top-candidates/06-comparative-results.md) |
| **Claim Retention (@ 200t Cap)** | **113 / 116 (97.4%)** retained; **27 / 30 CVs** needed zero cuts; **18** filler claims auto-stripped | [`06-comparative-results.md`](/docs/research/top-candidates/06-comparative-results.md) |
| **Stage 1 Positional Stability** | **3.9x more position-invariant** (`2.7%` vs. `10.5%` cohort swing under `inside-out`); `cand_30` preserved in middle | [`06-comparative-results.md`](/docs/research/top-candidates/06-comparative-results.md) |
| **Citation Grounding** | **49 / 49 (100.0%)** $O(1)$ pointer hydration vs. **17 / 20 (85.0%)** canonical / **41 / 44 (93.2%)** combined raw free-text | [`06.1-citation-hydration-audit.md`](/docs/research/top-candidates/06.1-citation-hydration-audit.md) |
| **Stage 2/3 Top-3 Convergence** | **3 / 3 (100%)** Top-3 convergence (`cand_25`, `cand_27`, `cand_14`) and **2 / 2** `cand_11` Top-8 survival | [`06.2-top3-tournament-attention-and-bias-audit.md`](/docs/research/top-candidates/06.2-top3-tournament-attention-and-bias-audit.md) |
| **Positional Bias Cancellation** | **47.8% (44/92)** Stage 2 shifts & **8** `#4 vs #5` flips canceled; **87.5% (14/16)** Stage 3A shifts smoothed; **100% (5/5)** Stage 3B `Candidate B` recency flips caught | [`06.2-top3-tournament-attention-and-bias-audit.md`](/docs/research/top-candidates/06.2-top3-tournament-attention-and-bias-audit.md) |

## Related Documentation

- [`/docs/research/top-candidates/bench/README.md`](/docs/research/top-candidates/bench/README.md) — Benchmark outputs, `jobs.json` presets, and CLI reproduction commands.
- [`/docs/research/ppt-reference.md`](/docs/research/ppt-reference.md) — Presentation slide briefs and plain-English pitch guide.
- [`/data/datasets/README.md`](/data/datasets/README.md) — 3-tier dataset provenance (`source/`, `snapshots/`, `derived/`).
