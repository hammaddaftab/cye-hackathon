# HireFlow

**Live App:** [https://hireflow-cye.vercel.app/](https://hireflow-cye.vercel.app/)

Hireflow is a resume screening assistant for independent recruiters and SMBs who hire without an intelligent ATS, as is the norm in Pakistan. It targets those who can not pay upfront. It follows a pay-on-compute approach rather than subscription plans targeting oneoff users and does not require a company wide migration for employers either. Recruiters upload resumes (PDF/DOCX/TXT); each is parsed once into a structured profile and matched against custom job requirements. 

The output is deliberately not another black-box accept/reject score. A single score is built for ranking thousands of candidates from one shared pool—a job board—and is less suited to the few hundreds applicants an independent recruiter screens from their own scattered sources. Hireflow therefore shows every requirement with an evidence status—confirmed, ambiguous, contradicted, or not stated—backed by the literal resume quote. The recruiter makes the final call while still moving through the pool fast enough to screen hundreds of candidates without losing that agency.

Unlike local incumbents such as Rozee, which only screens candidates already posted to its own database, Hireflow works on any resume a recruiter already has providing unbounded accessibility and no lock-in. Deterministic filters also show, instantly, how many candidates fall into each experience, salary, or city bracket before reading a single resume.

---

## Tech Stack

- **Framework**: Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS (Material Design 3 tokens)
- **State**: Redux Toolkit
- **Database & Storage**: PostgreSQL, Drizzle ORM, local disk storage with optional Vercel Blob sync
- **AI Integration**: Vercel AI SDK (`@ai-sdk/google` with free-tier Google AI Studio Gemini models)

---

## Quick Start

For full setup, Docker Postgres instructions, environment variables, and Vercel deployment steps, see [`/docs/LOCAL_SETUP.md`](/docs/LOCAL_SETUP.md).

```bash
# 1. Install dependencies
npm install

# 2. Create local Postgres database
createdb hireflow

# 3. Copy environment template and set DATABASE_URL
# - Uses local disk storage automatically when BLOB_READ_WRITE_TOKEN is unset
# - Free Google AI Studio key (LLM_PROVIDER=google, GOOGLE_GENERATIVE_AI_API_KEY) is only needed for live LLM parsing
cp .env.example .env

# 4. Run migrations and load offline seeded datasets (9 Go Backend + 30 NUST BSCS CVs)
npm run db:reset

# 5. Start the development server
npm run dev
```

Open `http://localhost:3000`. Seeded browsing, PDF viewing, deterministic filtering, and precomputed tournament exploration work with no API key.

---

## Documentation

| Document | Description |
|---|---|
| [`/docs/LOCAL_SETUP.md`](/docs/LOCAL_SETUP.md) | Step-by-step local setup, PostgreSQL/Docker configuration, offline PDF serving, and cloud deployment |
| [`/docs/IDEA_AND_RESEARCH.md`](/docs/IDEA_AND_RESEARCH.md) | Product thesis, Pakistan market positioning, and Top Candidates problem statement |
| [`/docs/ARCHITECTURE.md`](/docs/ARCHITECTURE.md) | System architecture, ingestion pipeline, storage fallback, and deterministic evaluation layers |
| [`/docs/DATA_INGRESS_FLOW.md`](/docs/DATA_INGRESS_FLOW.md) | Sequential upload and extraction flow |
| [`/docs/research/README.md`](/docs/research/README.md) | Emergent candidate ranking benchmarks, positional bias audits, and reproduction commands |
| [`/data/datasets/README.md`](/data/datasets/README.md) | 3-tier dataset provenance (`source/`, `snapshots/`, `derived/`) |
