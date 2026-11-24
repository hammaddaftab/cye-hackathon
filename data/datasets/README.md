# Datasets & Provenance Model

All dataset data lives under `/data/datasets/<id>/` following a strict 3-tier provenance convention:

1. **`source/`** — Hand-authored or raw external inputs. Never overwritten by scripts.
2. **`snapshots/`** — Expensive, non-deterministic LLM API outputs recorded on disk. Not deterministic derivations.
3. **`derived/`** — Cheap ($0) deterministic local transforms produced by scripts from `source/` and/or `snapshots/`.

## Script Categories

- [`/scripts/derive/`](/scripts/derive): $0 deterministic file transforms (no LLM, no DB) — run via `npm run derive:go-backend` and `npm run derive:nust-bscs`.
- [`/scripts/bench/`](/scripts/bench): LLM snapshot and evaluation runners — run via `npm run research:exp1`, `npm run research:axes`, and `npm run research:rank`.
- [`/scripts/db/`](/scripts/db): Operational DB and Blob storage sync scripts (no LLM) — run via `npm run db:sync-blob` (see [`/docs/LOCAL_SETUP.md`](/docs/LOCAL_SETUP.md)).

## Seed Loader Boundary

[`/src/db/seeds/`](/src/db/seeds) contains only thin TypeScript loader modules that import dataset JSON files from `/data/datasets/` and insert them into PostgreSQL.

## Dataset Lineage

| Dataset | `source/` | `snapshots/` (LLM) | `derived/` ($0 Deterministic) |
|---|---|---|---|
| `go-backend` (`job-go-backend`, 9 synthetic CVs) | [job.json](/data/datasets/go-backend/source/job.json), [groups.json](/data/datasets/go-backend/source/groups.json), [profiles](/data/datasets/go-backend/source/profiles) | None (hand-authored profiles) | [pdfs](/data/datasets/go-backend/derived/pdfs), [uploads.json](/data/datasets/go-backend/derived/uploads.json) |
| `nust-bscs-2025` (`job-grad-ai-swe`, 30 real NUST CVs) | [BSCS-2025-Graduate-Booklet.pdf](/data/datasets/nust-bscs-2025/source/BSCS-2025-Graduate-Booklet.pdf), [job.json](/data/datasets/nust-bscs-2025/source/job.json), [groups.json](/data/datasets/nust-bscs-2025/source/groups.json) | [snapshots/claims](/data/datasets/nust-bscs-2025/snapshots/claims), [bench results](/docs/research/top-candidates/bench) | [derived/cvs](/data/datasets/nust-bscs-2025/derived/cvs), [derived/digests](/data/datasets/nust-bscs-2025/derived/digests), [profiles.json](/data/datasets/nust-bscs-2025/derived/profiles.json), [uploads.json](/data/datasets/nust-bscs-2025/derived/uploads.json), [precomputed-tournament.json](/data/datasets/nust-bscs-2025/derived/precomputed-tournament.json) |
