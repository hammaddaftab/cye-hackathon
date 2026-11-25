# CV Test Pool Directory (Experiment 1: Extraction Recall Audit)

## Purpose
This directory holds the derived curriculum vitae (CV) documents used to evaluate Mechanism E proposition extraction recall, held-out differentiator preservation, and fact token budgets.

Refer to the experiment specification in [/docs/research/top-candidates/05-test-bench.md](/docs/research/top-candidates/05-test-bench.md) (Section 4, Experiment 1).

## Usage
1. Place candidate resumes in this directory as `.pdf` or `.txt` files (or derive them from the booklet via [/scripts/derive/extract-booklet-resumes.py](/scripts/derive/extract-booklet-resumes.py)).
   - Resumes should include candidates with held-out planted differentiators (Section 3.1 of `05-test-bench.md`).
   - Filenames should follow a consistent naming convention, e.g. `cand_01_backend.pdf`, `cand_02_lead.txt`.
2. Execute the extraction audit:
   ```bash
   npm run research:exp1
   ```
   Or run directly with custom parameters:
   ```bash
   NODE_OPTIONS='--conditions=react-server' npx tsx --env-file=.env scripts/bench/extraction-recall-audit.ts --dir data/datasets/nust-bscs-2025/derived/cvs --claims-dir data/datasets/nust-bscs-2025/snapshots/claims --digests-dir data/datasets/nust-bscs-2025/derived/digests --out docs/research/top-candidates/bench/01-extraction/n30 --provider openai --model gpt-4o-mini --budget 200
   ```

### Command-Line Arguments
- `--dir <path>`: Input directory containing CV files (default: `data/datasets/nust-bscs-2025/derived/cvs`).
- `--claims-dir <path>`: Output directory for LLM `*.claims.json` snapshots (default: `data/datasets/nust-bscs-2025/snapshots/claims`).
- `--digests-dir <path>`: Output directory for $0 derived digest files (default: `data/datasets/nust-bscs-2025/derived/digests`).
- `--out <path>`: Output directory for the aggregate summary report (default: `docs/research/top-candidates/bench/01-extraction/n30`).
- `--budget <tokens>`: Maximum token budget for compact serialized digests (default: `200`).
- `--provider <name>`: LLM provider name (`openai`, `google`, `mock`).
- `--model <name>`: Model identifier (e.g. `gpt-4o-mini`, `gemini-1.5-flash`).
- `--timeout <ms>` or `--timeout-ms <ms>`: Extraction request timeout in milliseconds. If omitted or 0, timeout is infinite (disabled).
- `--limit <n>`: Limit execution to the first `n` discovered resumes.

## Output Artifacts
- LLM snapshots in `/data/datasets/nust-bscs-2025/snapshots/claims/`:
  - `<cv_name>.claims.json`: Full extracted `role_claims`, `notable_signals`, work history refs, cleanup stats, uncapped/budgeted token breakdowns, and LLM token usage for each candidate.
- Derived digests in `/data/datasets/nust-bscs-2025/derived/digests/`:
  - `<cv_name>.digest.txt`: Deterministically serialized Mechanism E uncapped pointer-backed digest.
  - `<cv_name>.digest.budget.txt`: Deterministically serialized Mechanism E budgeted digest adhering to `--budget`.
- Aggregate summary in `/docs/research/top-candidates/bench/01-extraction/n30/`:
  - `summary.md`: Structured markdown report with min/median/max digest tokens, compression ratios, per-CV breakdown, and safety net drop counts.
