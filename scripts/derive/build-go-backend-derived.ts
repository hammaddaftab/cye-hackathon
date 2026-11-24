// Script to derive PDFs and uploads.json for the 9 synthetic Go Backend candidates
// Reads data/datasets/go-backend/source/profiles/*.json (never mutates source/)
// Outputs:
// 1. data/datasets/go-backend/derived/pdfs/*.pdf (compiled via scripts/derive/md-to-pdf.py; skipped with --uploads-only)
// 2. data/datasets/go-backend/derived/uploads.json (storage://resumes/<file> URIs, linked candidateId, status: "extracted")

import { createHash } from "node:crypto";
import { execFile } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, readFileSync, unlinkSync, writeFileSync } from "node:fs";
import os from "node:os";
import { join, resolve } from "node:path";
import { promisify } from "node:util";
import type { ParsedCandidateProfile } from "../../src/entities/candidate";

const execFileAsync = promisify(execFile);

const PROFILES_DIR = resolve("data/datasets/go-backend/source/profiles");
const PDFS_DIR = resolve("data/datasets/go-backend/derived/pdfs");
const UPLOADS_JSON_PATH = resolve("data/datasets/go-backend/derived/uploads.json");
const MD_TO_PDF_SCRIPT = resolve("scripts/derive/md-to-pdf.py");

interface DerivedUploadRow {
  id: string;
  filename: string;
  size: number;
  contentType: string;
  blobUrl: string;
  pathname: string;
  hash: string;
  jobId: string;
  candidateId: string | null;
  status: string;
  errorMessage: string | null;
  createdAt: string;
  updatedAt: string;
}

function deriveUploadId(filename: string): string {
  const slug = filename.replace(/_resume\.pdf$/i, "").replace(/\.pdf$/i, "");
  return `upl_${slug}`;
}

function formatEmploymentType(value?: string): string {
  if (!value) return "";
  if (value === "full_time") return "Full-Time";
  if (value === "part_time") return "Part-Time";
  if (value === "internship") return "Internship";
  if (value === "contract") return "Contract";
  return value;
}

function splitSentences(rawDescription: string): string[] {
  return rawDescription
    .split(/(?<=[.!?])\s+(?=[A-Z0-9])/)
    .map((s) => s.trim())
    .filter(Boolean);
}

// Renders a ParsedCandidateProfile to an ephemeral Markdown string preserving all persona nuances
function renderProfileToMarkdown(profile: ParsedCandidateProfile): string {
  const lines: string[] = [];

  lines.push(`# ${profile.identity.name}`);

  const contactParts: string[] = [];
  if (profile.identity.location?.raw) {
    contactParts.push(profile.identity.location.raw);
  }
  if (profile.identity.email) {
    contactParts.push(profile.identity.email);
  }
  if (profile.identity.phone) {
    contactParts.push(profile.identity.phone);
  }
  if (profile.identity.cnic) {
    contactParts.push(`CNIC: ${profile.identity.cnic}`);
  }
  for (const link of profile.identity.links || []) {
    const label = link.platform?.raw || link.platform?.normalized || "Link";
    if (link.address) {
      contactParts.push(`${label}: ${link.address}`);
    }
  }
  if (contactParts.length > 0) {
    lines.push(contactParts.join(" | "));
  }
  lines.push("");

  if (profile.work_history?.entries && profile.work_history.entries.length > 0) {
    lines.push("## Work Experience");
    lines.push("");
    for (const entry of profile.work_history.entries) {
      const title = entry.title || "Software Engineer";
      const employer = entry.employer || "Employer";
      const endDate = entry.is_current ? "Present" : entry.end_date || "Present";
      const dateRange = entry.start_date ? `${entry.start_date} - ${endDate}` : endDate;
      const empType = formatEmploymentType(entry.employment_type?.value);
      const meta = empType ? `${dateRange} | ${empType}` : dateRange;

      lines.push(`### ${title} — ${employer}`);
      lines.push(`*${meta}*`);
      lines.push("");

      if (entry.raw_description) {
        const bullets = splitSentences(entry.raw_description);
        for (const b of bullets) {
          lines.push(`- ${b}`);
        }
        lines.push("");
      }
    }
  }

  if (profile.education?.entries && profile.education.entries.length > 0) {
    lines.push("## Education");
    lines.push("");
    for (const edu of profile.education.entries) {
      const degree = edu.degree_level?.raw || edu.degree_level?.normalized || "Degree";
      const field = edu.field?.raw || edu.field?.normalized;
      const inst = edu.institution?.raw || edu.institution?.normalized || "University";
      const endDate = edu.is_current ? "Present" : edu.end_date || "";
      const dates = edu.start_date && endDate ? `${edu.start_date} - ${endDate}` : edu.start_date || endDate;
      const parts = [field ? `${degree} in ${field}` : degree, inst];
      if (dates) parts.push(dates);
      if (edu.grade) parts.push(edu.grade);
      lines.push(`- **${parts[0]}** — ${parts.slice(1).join(" | ")}`);
    }
    lines.push("");
  }

  // Only emit Skills section when skills_declared is non-empty (preserves hidden-gem vs keyword-stuffer contrast)
  const declaredSkills = profile.skills_declared?.skills_declared || [];
  if (declaredSkills.length > 0) {
    lines.push("## Skills");
    lines.push("");
    lines.push(declaredSkills.join(", "));
    lines.push("");
  }

  const signals = profile.notable_signals?.signals || [];
  if (signals.length > 0) {
    lines.push("## Notable Achievements");
    lines.push("");
    for (const sig of signals) {
      const label = sig.context_label || "Highlight";
      const detail = sig.evidence_span || sig.compact_action;
      lines.push(`- **${label}:** ${detail}`);
    }
    lines.push("");
  }

  // Only emit non-null logistics fields (preserves logistics-silent vs out-of-band contrast)
  const logisticsLines: string[] = [];
  if (profile.logistics?.salary_expectation?.raw) {
    logisticsLines.push(`- **Expected Compensation:** ${profile.logistics.salary_expectation.raw}`);
  }
  if (profile.logistics?.notice_period?.raw) {
    logisticsLines.push(`- **Notice Period:** ${profile.logistics.notice_period.raw}`);
  }
  if (profile.logistics?.stated_relocation_willingness && profile.logistics.stated_relocation_willingness !== "not_mentioned") {
    logisticsLines.push(`- **Relocation:** ${profile.logistics.stated_relocation_willingness}`);
  }
  if (profile.logistics?.stated_availability && profile.logistics.stated_availability !== "not_mentioned") {
    logisticsLines.push(`- **Availability:** ${profile.logistics.stated_availability}`);
  }
  if (profile.logistics?.languages && profile.logistics.languages.length > 0) {
    logisticsLines.push(`- **Languages:** ${profile.logistics.languages.join(", ")}`);
  }

  if (logisticsLines.length > 0) {
    lines.push("## Availability & Preferences");
    lines.push("");
    lines.push(...logisticsLines);
    lines.push("");
  }

  return lines.join("\n");
}

async function compileMarkdownToPdf(mdContent: string, outputPdfPath: string, slug: string): Promise<void> {
  const tmpMdPath = join(os.tmpdir(), `hireflow_go_backend_${slug}_${Date.now()}.md`);
  writeFileSync(tmpMdPath, mdContent, "utf-8");
  try {
    await execFileAsync("python3", [MD_TO_PDF_SCRIPT, tmpMdPath, outputPdfPath]);
  } finally {
    if (existsSync(tmpMdPath)) {
      unlinkSync(tmpMdPath);
    }
  }
}

async function main() {
  const uploadsOnly = process.argv.includes("--uploads-only");
  const profileFiles = readdirSync(PROFILES_DIR)
    .filter((f) => f.endsWith(".json"))
    .sort();

  if (profileFiles.length === 0) {
    throw new Error(`No profile JSON files found in ${PROFILES_DIR}`);
  }

  mkdirSync(PDFS_DIR, { recursive: true });

  const uploadRows: DerivedUploadRow[] = [];

  for (const file of profileFiles) {
    const profilePath = join(PROFILES_DIR, file);
    const profile = JSON.parse(readFileSync(profilePath, "utf-8")) as ParsedCandidateProfile;
    const filename = profile.source_document.filename;
    const uploadId = deriveUploadId(filename);
    const pdfPath = join(PDFS_DIR, filename);

    if (!uploadsOnly) {
      const mdContent = renderProfileToMarkdown(profile);
      await compileMarkdownToPdf(mdContent, pdfPath, uploadId);
    } else if (!existsSync(pdfPath)) {
      throw new Error(`Missing PDF at ${pdfPath}. Re-run without --uploads-only.`);
    }

    const pdfBuffer = readFileSync(pdfPath);
    const hash = createHash("sha256").update(pdfBuffer).digest("hex");

    uploadRows.push({
      id: uploadId,
      filename,
      size: pdfBuffer.length,
      contentType: "application/pdf",
      blobUrl: `storage://resumes/${filename}`,
      pathname: `resumes/${filename}`,
      hash,
      jobId: profile.applied_job_id || "job-go-backend",
      candidateId: profile.id,
      status: "extracted",
      errorMessage: null,
      createdAt: profile.created_at,
      updatedAt: profile.updated_at,
    });

    console.log(
      `${uploadsOnly ? "Indexed" : "Derived"} ${filename} (${pdfBuffer.length} bytes) -> ${uploadId} (${profile.id})`
    );
  }

  // Sort newest-first to match default upload queue ordering
  uploadRows.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  writeFileSync(UPLOADS_JSON_PATH, `${JSON.stringify(uploadRows, null, 2)}\n`, "utf-8");
  console.log(`\nWrote ${UPLOADS_JSON_PATH} (${uploadRows.length} upload records).`);
}

main().catch((err) => {
  console.error("Failed to derive go-backend dataset:", err);
  process.exit(1);
});
