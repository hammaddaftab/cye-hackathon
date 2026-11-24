// Opt-in cloud storage sync script for Vercel Blob deployments
// Requires BLOB_READ_WRITE_TOKEN and an already migrated + seeded Postgres database
// Uploads derived PDFs from data/datasets/*/derived/ to Vercel Blob and updates resume_uploads rows in Postgres

import { createHash } from "node:crypto";
import { promises as fs } from "node:fs";
import path from "node:path";
import { eq, inArray } from "drizzle-orm";
import { db, resumeUploads, conn } from "../../src/db";
import { SEED_RESUME_UPLOADS } from "../../src/db/seeds/resumes";
import { uploadResumeToBlob } from "../../src/lib/storage/server";

type DatasetFilter = "all" | "go-backend" | "nust-bscs-2025";

function parseDatasetFilter(argv: string[]): DatasetFilter {
  const idx = argv.indexOf("--dataset");
  if (idx === -1) return "all";
  const value = argv[idx + 1];
  if (value === "go-backend" || value === "nust-bscs-2025") {
    return value;
  }
  throw new Error(`Invalid --dataset value '${value}'. Expected 'go-backend' or 'nust-bscs-2025'.`);
}

function resolveDerivedPdfPath(jobId: string, filename: string): string {
  const subdir =
    jobId === "job-go-backend"
      ? path.join("data", "datasets", "go-backend", "derived", "pdfs")
      : path.join("data", "datasets", "nust-bscs-2025", "derived", "cvs");
  return path.resolve(process.cwd(), subdir, filename);
}

async function syncBlobStorage() {
  if (!process.env.BLOB_READ_WRITE_TOKEN) {
    throw new Error(
      "BLOB_READ_WRITE_TOKEN is not set. Set it in .env before running db:sync-blob (local dev does not need Vercel Blob)."
    );
  }

  const filter = parseDatasetFilter(process.argv.slice(2));
  const targets = SEED_RESUME_UPLOADS.filter((upload) => {
    if (filter === "go-backend") return upload.jobId === "job-go-backend";
    if (filter === "nust-bscs-2025") return upload.jobId === "job-grad-ai-swe";
    return true;
  });

  const targetIds = targets.map((t) => t.id);
  const existingRows = await db
    .select({ id: resumeUploads.id })
    .from(resumeUploads)
    .where(inArray(resumeUploads.id, targetIds));

  if (existingRows.length === 0) {
    throw new Error(
      "No matching seeded rows found in resume_uploads. Run 'npm run db:reset' (or 'npm run db:migrate && npm run db:seed') first."
    );
  }

  const existingIdSet = new Set(existingRows.map((r) => r.id));
  console.log(`Syncing ${existingIdSet.size}/${targets.length} derived PDF(s) to Vercel Blob (filter: ${filter})...`);

  let updatedCount = 0;
  for (const upload of targets) {
    if (!existingIdSet.has(upload.id)) {
      console.warn(`  [SKIP] ${upload.id} not present in resume_uploads`);
      continue;
    }

    const pdfPath = resolveDerivedPdfPath(upload.jobId, upload.filename);
    const pdfBuffer = await fs.readFile(pdfPath);
    const hash = createHash("sha256").update(pdfBuffer).digest("hex");

    const blobResult = await uploadResumeToBlob(upload.filename, pdfBuffer, {
      contentType: "application/pdf",
    });

    await db
      .update(resumeUploads)
      .set({
        blobUrl: blobResult.url,
        pathname: blobResult.pathname,
        size: pdfBuffer.length,
        hash,
        updatedAt: new Date(),
      })
      .where(eq(resumeUploads.id, upload.id));

    updatedCount++;
    console.log(`  [SYNCED] ${upload.id} -> ${blobResult.url}`);
  }

  console.log(`\nSuccessfully synced ${updatedCount} upload record(s) to Vercel Blob.`);
}

syncBlobStorage()
  .catch((err) => {
    console.error("Blob storage sync failed:", err instanceof Error ? err.message : err);
    process.exitCode = 1;
  })
  .finally(() => conn.end());
