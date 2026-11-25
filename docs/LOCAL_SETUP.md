# Local Setup & Deployment Guide

This guide covers cloning, configuring, seeding, and running HireFlow locally — and optionally syncing PDFs to Vercel Blob for cloud deployments.

---

## 1. Prerequisites

| Dependency | Required? | Purpose |
|---|---|---|
| **Node.js 20+** and **npm** | Required | Next.js app runtime, Drizzle migrations, seeders, and TypeScript scripts |
| **PostgreSQL 14+** | Required | Primary application database (local or Docker) |
| **LLM API Key** (`OPENAI_API_KEY` or `GOOGLE_GENERATIVE_AI_API_KEY`) | Optional | Needed only for live resume upload ingestion (`/uploads`), live AI evaluations, and live Top-Candidates tournament runs. Seeded views and deterministic filtering work without any API key. |
| **Python 3** + `markdown`, `weasyprint`, `pdftotext` | Optional | Needed only if you edit source resumes or re-derive PDFs via `/scripts/derive/`. All 39 derived PDFs are already committed in `/data/datasets/`. |

---

## 2. Local Setup (Step by Step)

### Step 1: Install dependencies

```bash
npm install
```

### Step 2: Start PostgreSQL and create the database

Using a local PostgreSQL installation:

```bash
createdb hireflow
```

Or using Docker:

```bash
docker run -d \
  --name hireflow-postgres \
  -e POSTGRES_USER=postgres \
  -e POSTGRES_PASSWORD=12345678 \
  -e POSTGRES_DB=hireflow \
  -p 5432:5432 \
  postgres:16
```

### Step 3: Configure environment variables

Copy [`/.env.example`](/.env.example) to `.env`:

```bash
cp .env.example .env
```

Review the key settings in `.env`:

| Variable | Local Setting | Notes |
|---|---|---|
| `DATABASE_URL` | `postgresql://postgres:12345678@localhost:5432/hireflow` | Required. Update credentials/port if your local Postgres differs. |
| `NODE_OPTIONS` | `--network-family-autoselection-attempt-timeout=5000` | Prevents Node IPv6/IPv4 dual-stack connection timeouts to Postgres and external APIs. |
| `BLOB_READ_WRITE_TOKEN` | *(leave empty)* | Leave blank locally. Uploads and seeded PDFs use local disk storage (`storage://resumes/...`). |
| `LLM_PROVIDER` | `openai` or `google` | Optional. Defaults to `openai`. |
| `OPENAI_API_KEY` / `GOOGLE_GENERATIVE_AI_API_KEY` | *(optional)* | Required only for live AI ingestion, live evaluations, or live Top-Candidates re-runs. |
| `EXTRACTION_MODE` | `llm` or `heuristic` | Defaults to `llm`. |

### Step 4: Migrate and seed the database

Run a clean reset + migration + full offline seed:

```bash
npm run db:reset
```

Alternative commands:
- **Non-destructive first-time setup** (if the database is already empty):
  ```bash
  npm run db:migrate && npm run db:seed
  ```
- **Jobs-only clean database** (no pre-seeded candidates or uploads):
  ```bash
  npm run db:reset:clean
  ```

### Step 5: Start the dev server

```bash
npm run dev
```

Open `http://localhost:3000`.

---

## 3. Seeded Datasets & Local PDF Serving

`npm run db:seed` loads two self-contained datasets from [`/data/datasets/`](/data/datasets) via thin loaders in [`/src/db/seeds/`](/src/db/seeds):

1. **`job-go-backend`** (9 synthetic Go Backend candidates) — [`/data/datasets/go-backend/`](/data/datasets/go-backend)
2. **`job-grad-ai-swe`** (30 real NUST BSCS 2025 candidates + precomputed tournament) — [`/data/datasets/nust-bscs-2025/`](/data/datasets/nust-bscs-2025)

How PDFs work locally without Vercel Blob:
- Seeded upload records store `blobUrl: "storage://resumes/<filename>"`.
- Candidate profiles point to `/api/resumes/<uploadId>/view`.
- [`/src/app/api/resumes/[id]/view/route.ts`](/src/app/api/resumes/%5Bid%5D/view/route.ts) and [`/src/lib/storage/blobStorage.ts`](/src/lib/storage/blobStorage.ts) automatically resolve local files from `.uploads/resumes/`, `/data/datasets/nust-bscs-2025/derived/cvs/`, and `/data/datasets/go-backend/derived/pdfs/`.
- No Python or Vercel Blob setup is required to view or ingest seeded resumes locally.

---

## 4. Cloud / Vercel Deployment Setup

When deploying against a cloud PostgreSQL database and Vercel Blob:

1. Point `DATABASE_URL` in `.env` to your cloud PostgreSQL instance and set `BLOB_READ_WRITE_TOKEN`.
2. Migrate and seed the database:
   ```bash
   npm run db:reset
   ```
   *(Or `npm run db:migrate && npm run db:seed` if you do not want to drop existing schemas.)*
3. Sync the 39 derived PDFs from [`/data/datasets/`](/data/datasets) to Vercel Blob and update `resume_uploads` in Postgres:
   ```bash
   npm run db:sync-blob
   ```
   You can optionally filter to one dataset with `--dataset go-backend` or `--dataset nust-bscs-2025`.

`db:sync-blob` never modifies Git-tracked files. Once synced, `GET /api/resumes/[id]/view` automatically 302-redirects to the Vercel Blob CDN URLs stored in Postgres.

---

## 5. Re-deriving Datasets & Running Research Benchmarks

See [`/data/datasets/README.md`](/data/datasets/README.md) for the 3-tier provenance model (`source/`, `snapshots/`, `derived/`).

| Task | Command | Cost / Requirements |
|---|---|---|
| Re-derive `go-backend` PDFs + `uploads.json` | `npm run derive:go-backend` | $0 (requires Python 3 + `markdown` + `weasyprint`) |
| Re-derive `nust-bscs-2025` `profiles.json`, `uploads.json`, and `precomputed-tournament.json` | `npm run derive:nust-bscs` | $0 (Node/tsx only) |
| Re-extract 30 raw `.md` / `.pdf` CVs from NUST booklet | `python3 scripts/derive/extract-booklet-resumes.py` | $0 (requires `pdftotext` + `weasyprint`) |
| Run Experiment 1 extraction recall audit | `npm run research:exp1` | LLM API key |
| Run Stage 1 emergent axes discovery | `npm run research:axes` | LLM API key |
| Run Stage 2/3 comparative ranking benchmark | `npm run research:rank` | LLM API key |

---

## 6. Troubleshooting

- **Postgres connection hangs or times out**: Ensure `NODE_OPTIONS=--network-family-autoselection-attempt-timeout=5000` is set (included automatically in all `package.json` scripts).
- **Database `"hireflow"` does not exist**: Create it first with `createdb hireflow` (or update `DATABASE_URL` in `.env` to point to an existing database).
- **Live upload or live tournament button disabled / falls back**: Set `OPENAI_API_KEY` or `GOOGLE_GENERATIVE_AI_API_KEY` in `.env` and restart `npm run dev`. Seeded candidate browsing, filtering, groups, and precomputed tournament views still work without an API key.
