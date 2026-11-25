# Demo Setup Commands

For complete clone-to-running setup instructions (including PostgreSQL, `.env`, and cloud Blob sync), see [`/docs/LOCAL_SETUP.md`](/docs/LOCAL_SETUP.md).

Hireflow seeds two self-contained datasets under [`/data/datasets/`](/data/datasets):
- **`job-go-backend`** (9 synthetic Go Backend candidates): Source spec & profiles in [`/data/datasets/go-backend/source/`](/data/datasets/go-backend/source), derived PDFs & uploads in [`/data/datasets/go-backend/derived/`](/data/datasets/go-backend/derived).
- **`job-grad-ai-swe`** (30 NUST BSCS 2025 candidates): Source & snapshots in [`/data/datasets/nust-bscs-2025/`](/data/datasets/nust-bscs-2025), derived CVs, digests, profiles, uploads & tournament JSON in [`/data/datasets/nust-bscs-2025/derived/`](/data/datasets/nust-bscs-2025/derived).

[`/src/db/seeds/`](/src/db/seeds) contains thin TypeScript loaders that read these datasets into PostgreSQL.

---

### Database & Cloud Sync Commands

| Purpose | Command |
|---|---|
| Seed all datasets (jobs, candidates, uploads, groups) | `npm run db:seed` |
| Full DB reset + migrate + offline seed | `npm run db:reset` |
| Fresh DB with jobs only | `npm run db:reset:clean` |
| Seed jobs only | `npm run db:seed:jobs` |
| Upload derived PDFs to Vercel Blob & update DB URLs (cloud deploys) | `npm run db:sync-blob` |

### Offline Dataset Derivation Commands ($0)

| Purpose | Command |
|---|---|
| Compile `go-backend` PDFs from source profiles & build `derived/uploads.json` | `npm run derive:go-backend` |
| Build `nust-bscs-2025` `derived/profiles.json`, `uploads.json` & `precomputed-tournament.json` | `npm run derive:nust-bscs` |
