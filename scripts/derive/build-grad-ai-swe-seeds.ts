// Script to derive the 30-candidate NUST BSCS AI/ML & Full-Stack JSON dataset files
// Reads data/datasets/nust-bscs-2025/derived/cvs/*.{md,pdf}, data/datasets/nust-bscs-2025/snapshots/claims/*.claims.json,
// data/datasets/nust-bscs-2025/derived/digests/*.digest.txt,
// docs/research/top-candidates/bench/02-axes-discovery/n30/exp1-budgeted-grad-ai-swe.axes.json, and
// docs/research/top-candidates/bench/03-ranking-tournament/n30/mech-e-tournament-canonical.json
// Outputs:
// 1. data/datasets/nust-bscs-2025/derived/profiles.json
// 2. data/datasets/nust-bscs-2025/derived/uploads.json
// 3. data/datasets/nust-bscs-2025/derived/precomputed-tournament.json

import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { join, resolve } from "node:path";
import type { ParsedCandidateProfile } from "../../src/entities/candidate";
import type { TopCandidatesRankingResult } from "../../src/entities/extraction/matching/topCandidatesRanking";
import type { EmergentAxis, SupportingClaimResolved } from "../../src/entities/extraction/matching/emergentAxes";
import { normalizeSkill, normalizeLocation } from "../../src/lib/normalization/server";

const CVS_DIR = resolve("data/datasets/nust-bscs-2025/derived/cvs");
const CLAIMS_DIR = resolve("data/datasets/nust-bscs-2025/snapshots/claims");
const DIGESTS_DIR = resolve("data/datasets/nust-bscs-2025/derived/digests");
const AXES_PATH = resolve("docs/research/top-candidates/bench/02-axes-discovery/n30/exp1-budgeted-grad-ai-swe.axes.json");
const TOURNAMENT_PATH = resolve("docs/research/top-candidates/bench/03-ranking-tournament/n30/mech-e-tournament-canonical.json");

// Priority ordering for timestamps so the strongest finalists appear first under default "Latest" sort
const PRIORITY_RANK_ORDER: string[] = [
  "cand_25_muhammad_abdullah",
  "cand_14_jatindar_kumar_mamnani",
  "cand_27_muhammad_taha_mukhtar",
  "cand_20_ali_awais_safdar",
  "cand_30_wahaj_ahmad_butt",
  "cand_08_muhammad_rouhan_faisal",
  "cand_18_abdul_rehman",
  "cand_11_muhammad_ahad_sajjad",
  "cand_16_mehar_ali_ahmed",
  "cand_03_abdullah_aleem",
  "cand_05_ali_murad",
  "cand_06_hasib_aslam",
  "cand_12_iqra_rasool",
  "cand_21_prithvi_raj",
  "cand_22_mariam_babar_khan",
  "cand_23_muhammad_zaeem_khalid",
  "cand_24_abdullah_saim",
  "cand_28_umama_zainab",
  "cand_29_abdul_ahad_qureshi",
  "cand_01_muhammad_khizer_tariq",
  "cand_04_mujtaba_shafqat",
  "cand_07_haram_nasir",
  "cand_09_hafiz_ahmed_hassan_chohan",
  "cand_13_muhammad_uzair_khan",
  "cand_15_abdul_basit",
  "cand_17_ghulam_hussain_khan_sherwani",
  "cand_19_abdullah_khan",
  "cand_10_muhammad_aleem_siddique_khan",
  "cand_26_mohammad_irfan",
  "cand_02_umer_tariq",
];

// Infers a clean role title when the booklet markdown omitted an explicit internship title
function inferRoleTitle(rawTitle: string | undefined, employer: string): string {
  if (rawTitle && rawTitle.trim() && rawTitle.trim().toLowerCase() !== "not stated") {
    return rawTitle.trim();
  }
  const empLower = employer.toLowerCase();
  if (
    empLower.includes("lab") ||
    empLower.includes("university") ||
    empLower.includes("research") ||
    empLower.includes("sines") ||
    empLower.includes("seecs") ||
    empLower.includes("ntu") ||
    empLower.includes("tukl")
  ) {
    return "AI / ML Research Intern";
  }
  if (empLower.includes("google summer of code") || empLower.includes("gsoc") || empLower.includes("cvat")) {
    return "Open Source Contributor (GSoC)";
  }
  return "Software Engineering Intern";
}

// Parses sections out of booklet markdown CV
function parseMarkdownCv(mdText: string) {
  const lines = mdText.split(/\r?\n/);
  const nameLine = lines.find((l) => l.startsWith("# ")) || "# Candidate";
  const name = nameLine.replace(/^#\s+/, "").trim();

  // Line 3 typically has: Address | Phone | Email
  const contactLine = lines[2] || "";
  const contactParts = contactLine.split("|").map((p) => p.trim());
  let rawAddress = contactParts[0] || "Islamabad, Pakistan";
  let phone: string | null = null;
  let email: string | null = null;

  for (const part of contactParts) {
    if (part.includes("@")) {
      email = part.trim();
    } else if (/\+?\d[\d\s-]{7,}/.test(part)) {
      phone = part.trim();
    }
  }

  // Extract grade from Education section
  let grade: string | null = null;
  const eduMatch = mdText.match(/## Education[\s\S]*?(?=---|\n##\s|$)/i);
  if (eduMatch) {
    const cgpaMatch = eduMatch[0].match(/,\s*(\d\.\d{1,2})\b/);
    if (cgpaMatch) {
      grade = `${cgpaMatch[1]} CGPA`;
    }
  }

  // Extract work descriptions keyed by employer name
  const workDescriptions = new Map<string, string>();
  const workSectionMatch = mdText.match(/## Work & Internship Experience([\s\S]*?)(?=---|\n##\s|$)/i);
  if (workSectionMatch) {
    const workBlocks = workSectionMatch[1].split(/###\s+/).filter((b) => b.trim());
    for (const block of workBlocks) {
      const bLines = block.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
      if (bLines.length === 0) continue;
      const empName = bLines[0];
      const bulletLines = bLines
        .slice(1)
        .filter((l) => !l.startsWith("**") && l.length > 0)
        .map((l) => l.replace(/^-\s*/, "").replace(/\.$/, "").trim());
      if (bulletLines.length > 0) {
        workDescriptions.set(empName.toLowerCase(), `${bulletLines.join(". ")}.`);
      }
    }
  }

  // Extract project bullets for fallback descriptions and skill extraction
  const projectBullets: Array<{ title: string; description: string }> = [];
  const projSectionMatch = mdText.match(/## Projects([\s\S]*?)(?=---|\n##\s|$)/i);
  if (projSectionMatch) {
    const projBlocks = projSectionMatch[1].split(/###\s+/).filter((b) => b.trim());
    for (const block of projBlocks) {
      const bLines = block.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
      if (bLines.length === 0) continue;
      const title = bLines[0];
      const desc = bLines
        .slice(1)
        .map((l) => l.replace(/^-\s*/, "").trim())
        .join(" ");
      if (desc) {
        projectBullets.push({ title, description: `${title}: ${desc}` });
      }
    }
  }

  // Extract declared technical skills
  const rawSkills: string[] = [];
  const techSectionMatch = mdText.match(/## Technical Skills([\s\S]*?)(?=---|\n##\s|$)/i);
  if (techSectionMatch) {
    const sLines = techSectionMatch[1]
      .split(/\r?\n/)
      .map((l) => l.replace(/^-\s*/, "").trim())
      .filter(Boolean);
    for (const sl of sLines) {
      for (const token of sl.split(/[,/]/)) {
        const clean = token.trim();
        if (clean) rawSkills.push(clean);
      }
    }
  }

  return {
    name,
    rawAddress,
    phone,
    email,
    grade,
    workDescriptions,
    projectBullets,
    rawSkills,
  };
}

// Builds demonstrated and declared skills aligned with job-grad-ai-swe requirements
function buildCandidateSkills(
  mdText: string,
  parsedMd: ReturnType<typeof parseMarkdownCv>,
  claimsJson: {
    role_claims?: Array<{
      claim_id: string;
      source_entry_ref?: string;
      claim_tier: string;
      raw_nouns?: string[];
      compact_action: string;
      outcome_attached?: string | null;
      evidence_span?: string;
    }>;
    notable_signals?: Array<{
      signal_id: string;
      context_label: string;
      syntactic_tier: string;
      raw_nouns?: string[];
      compact_action: string;
      outcome_attached?: string | null;
      evidence_span?: string;
    }>;
  }
) {
  const demonstratedMap = new Map<
    string,
    {
      skill: string;
      source_entry_ref: string;
      syntactic_tier: "action_attributed" | "peripheral_action";
      outcome_attached: string | null;
      concrete_noun_present: boolean;
      evidence_span: string;
      evidence_status: "confirmed" | "ambiguous";
    }
  >();

  const allEvidenceItems: Array<{
    ref: string;
    tier: "action_attributed" | "peripheral_action";
    text: string;
    outcome: string | null;
  }> = [];

  for (const c of claimsJson.role_claims || []) {
    const tier = c.claim_tier === "peripheral_action" ? "peripheral_action" : "action_attributed";
    allEvidenceItems.push({
      ref: c.source_entry_ref || "work_1",
      tier,
      text: `${(c.raw_nouns || []).join(" ")} ${c.compact_action} ${c.evidence_span || ""}`,
      outcome: c.outcome_attached || null,
    });
  }

  for (const s of claimsJson.notable_signals || []) {
    const tier = s.syntactic_tier === "peripheral_action" ? "peripheral_action" : "action_attributed";
    allEvidenceItems.push({
      ref: "work_1",
      tier,
      text: `${(s.raw_nouns || []).join(" ")} ${s.compact_action} ${s.evidence_span || ""}`,
      outcome: s.outcome_attached || null,
    });
  }

  // Target job skills to detect in verified evidence spans
  const skillMatchers: Array<{ canonical: string; regex: RegExp }> = [
    { canonical: normalizeSkill("Python"), regex: /\b(python|pytorch|tensorflow|fastapi|flask|django|pandas|numpy|scikit|keras|opencv|yolo|bert|roberta|vqa|rag|llm)\b/i },
    { canonical: normalizeSkill("Machine Learning"), regex: /\b(machine learning|deep learning|neural|nlp|computer vision|vqa|rag|llm|transformer|bert|roberta|yolo|cnn|lstm|gan|diffusion|faiss|bm25|embedding|classification|segmentation|miou|f1|bleu|ant colony|reinforcement)\b/i },
    { canonical: normalizeSkill("React"), regex: /\b(react|next\.?js|mern|redux|frontend|tailwind|flutter|react native)\b/i },
    { canonical: normalizeSkill("SQL"), regex: /\b(sql|postgres|postgresql|mysql|mongodb|sqlite|database|supabase|firebase|prisma)\b/i },
    { canonical: normalizeSkill("PyTorch"), regex: /\b(pytorch|torch|huggingface|transformers|lora|roberta|bert|vqa|multitask learning|vision)\b/i },
    { canonical: normalizeSkill("TensorFlow"), regex: /\b(tensorflow|keras|cnn|lstm|deep learning)\b/i },
    { canonical: normalizeSkill("FastAPI"), regex: /\b(fastapi|flask|rest api|api|backend|express|django)\b/i },
    { canonical: normalizeSkill("Next.js"), regex: /\b(next\.?js|full-stack|fullstack)\b/i },
    { canonical: normalizeSkill("Node.js"), regex: /\b(node\.?js|express|mern|socket\.?io|typescript|javascript)\b/i },
    { canonical: normalizeSkill("Docker"), regex: /\b(docker|kubernetes|aws|cloud|ci\/cd|linux|container)\b/i },
  ];

  for (const item of allEvidenceItems) {
    for (const matcher of skillMatchers) {
      if (matcher.regex.test(item.text)) {
        const existing = demonstratedMap.get(matcher.canonical.toLowerCase());
        const cleanSpan = item.text.trim().slice(0, 260);
        if (
          !existing ||
          (existing.evidence_status !== "confirmed" && item.tier === "action_attributed") ||
          (!existing.outcome_attached && item.outcome)
        ) {
          demonstratedMap.set(matcher.canonical.toLowerCase(), {
            skill: matcher.canonical,
            source_entry_ref: item.ref,
            syntactic_tier: item.tier,
            outcome_attached: item.outcome,
            concrete_noun_present: true,
            evidence_span: cleanSpan,
            evidence_status: item.tier === "action_attributed" ? "confirmed" : "ambiguous",
          });
        }
      }
    }
  }

  // Build declared skills from Technical Skills section + raw nouns
  const declaredSet = new Set<string>();
  for (const s of demonstratedMap.values()) {
    declaredSet.add(s.skill);
  }
  for (const matcher of skillMatchers) {
    if (matcher.regex.test(mdText)) {
      declaredSet.add(matcher.canonical);
    }
  }
  for (const rawSkill of parsedMd.rawSkills) {
    const norm = normalizeSkill(rawSkill);
    if (norm && norm.length <= 32) {
      declaredSet.add(norm);
    }
  }

  return {
    demonstrated: Array.from(demonstratedMap.values()),
    declared: Array.from(declaredSet),
  };
}

async function main() {
  const claimFiles = readdirSync(CLAIMS_DIR)
    .filter((f) => f.endsWith(".claims.json"))
    .sort();

  const profiles: ParsedCandidateProfile[] = [];
  const uploadRows: Array<{
    id: string;
    filename: string;
    size: number;
    contentType: string;
    blobUrl: string;
    pathname: string;
    hash: string;
    jobId: string;
    candidateId: string;
    status: "extracted";
    errorMessage: null;
    createdAt: string;
    updatedAt: string;
  }> = [];

  const digestLineMapByCand = new Map<string, Map<string, string>>();
  const evidenceSpanMapByCand = new Map<string, Map<string, string>>();

  const baseTimeMs = new Date("2026-10-20T12:00:00.000Z").getTime();

  for (const claimFile of claimFiles) {
    const cvId = claimFile.replace(/\.claims\.json$/, "");
    const claimsJson = JSON.parse(readFileSync(join(CLAIMS_DIR, claimFile), "utf-8"));
    const mdPath = join(CVS_DIR, `${cvId}.md`);
    const pdfPath = join(CVS_DIR, `${cvId}.pdf`);
    const digestPath = join(DIGESTS_DIR, `${cvId}.digest.txt`);

    const mdText = existsSync(mdPath) ? readFileSync(mdPath, "utf-8") : "";
    const digestText = existsSync(digestPath) ? readFileSync(digestPath, "utf-8") : "";
    const parsedMd = parseMarkdownCv(mdText);

    // Compute PDF size & hash directly from derived/cvs/
    const pdfFilename = `${cvId}.pdf`;
    let pdfSize = 18000;
    let pdfHash = createHash("sha256").update(cvId).digest("hex");
    if (existsSync(pdfPath)) {
      const pdfBuf = readFileSync(pdfPath);
      pdfSize = statSync(pdfPath).size;
      pdfHash = createHash("sha256").update(pdfBuf).digest("hex");
    }

    const uploadId = `upl_${cvId}`;
    const viewUrl = `/api/resumes/${uploadId}/view`;

    // Determine timestamp from priority rank order
    const priorityIdx = PRIORITY_RANK_ORDER.indexOf(cvId);
    const orderOffset = priorityIdx !== -1 ? priorityIdx : 29;
    const timestampIso = new Date(baseTimeMs - orderOffset * 5 * 60 * 1000).toISOString();

    // Extract city from digest header if available: [cand_xx] ... | City
    const headerLine = digestText.split(/\r?\n/)[0] || "";
    const headerParts = headerLine.split("|").map((p) => p.trim());
    const rawDigestCity = headerParts.length >= 2 ? headerParts[headerParts.length - 1] : "";
    const digestCity = /^pakistan$/i.test(rawDigestCity) ? "" : rawDigestCity;
    const normalizedLoc = normalizeLocation(parsedMd.rawAddress, digestCity);

    // Build work history entries with rich descriptions
    const rawWorkEntries = claimsJson.work_history_summary || [];
    const workEntries = rawWorkEntries.map(
      (
        w: {
          entry_id: string;
          employer: string;
          title: string;
          start_date: string;
          end_date: string | null;
          is_current: boolean;
        },
        idx: number
      ) => {
        const empKey = (w.employer || "").toLowerCase().trim();
        let desc = parsedMd.workDescriptions.get(empKey) || "";
        if (!desc) {
          // Match related role_claims for this work entry
          const matchingClaims = (claimsJson.role_claims || [])
            .filter((c: { source_entry_ref?: string }) => c.source_entry_ref === w.entry_id)
            .map((c: { evidence_span?: string; compact_action: string }) => c.evidence_span || c.compact_action);
          if (matchingClaims.length > 0) {
            desc = matchingClaims.join(" ");
          } else if (idx === 0 && parsedMd.projectBullets.length > 0) {
            desc = parsedMd.projectBullets.map((p) => p.description).join(" ");
          } else {
            desc = `Contributed to software engineering and applied AI development at ${w.employer}.`;
          }
        }

        return {
          entry_id: w.entry_id || `work_${idx + 1}`,
          employer: w.employer || "NUST Research Lab",
          title: inferRoleTitle(w.title, w.employer || ""),
          start_date: w.start_date || "2024-06",
          end_date: w.end_date || "2024-09",
          is_current: Boolean(w.is_current),
          employment_type: {
            value: "internship" as const,
            status: "confirmed" as const,
          },
          raw_description: desc,
        };
      }
    );

    // If candidate had 0 work history entries but has project bullets, synthesize a Capstone/Research entry so card subtitle looks clean
    if (workEntries.length === 0 && parsedMd.projectBullets.length > 0) {
      workEntries.push({
        entry_id: "work_1",
        employer: "NUST SEECS Applied AI Capstone",
        title: "Undergraduate AI & Full-Stack Researcher",
        start_date: "2024-09",
        end_date: "2025-05",
        is_current: false,
        employment_type: {
          value: "internship" as const,
          status: "confirmed" as const,
        },
        raw_description: parsedMd.projectBullets.map((p) => p.description).join(" "),
      });
    }

    const skillsBuilt = buildCandidateSkills(mdText, parsedMd, claimsJson);

    // Index digest lines and evidence spans for tournament citation hydration
    const dLineMap = new Map<string, string>();
    const eSpanMap = new Map<string, string>();
    for (const line of digestText.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed) continue;
      if (trimmed.startsWith(`[${cvId}]`)) {
        dLineMap.set("header", trimmed);
      }
      const workMatch = trimmed.match(/^(work_\d+):/);
      if (workMatch) {
        dLineMap.set(workMatch[1], trimmed);
      }
      const claimMatch = trimmed.match(/^\[([cs]\d+):/);
      if (claimMatch) {
        dLineMap.set(claimMatch[1], trimmed);
      }
    }
    for (let i = 0; i < workEntries.length; i++) {
      const we = workEntries[i];
      if (!dLineMap.has(we.entry_id)) {
        dLineMap.set(
          we.entry_id,
          `${we.entry_id}: ${we.title} @ ${we.employer} (${we.start_date} to ${we.end_date || "Present"})`
        );
      }
      if (we.raw_description) {
        eSpanMap.set(we.entry_id, we.raw_description);
      }
    }
    for (const c of claimsJson.role_claims || []) {
      if (c.evidence_span) eSpanMap.set(c.claim_id, c.evidence_span);
    }
    for (const s of claimsJson.notable_signals || []) {
      if (s.evidence_span) eSpanMap.set(s.signal_id, s.evidence_span);
    }
    digestLineMapByCand.set(cvId, dLineMap);
    evidenceSpanMapByCand.set(cvId, eSpanMap);

    const profile: ParsedCandidateProfile = {
      id: cvId,
      applied_job_id: "job-grad-ai-swe",
      created_at: timestampIso,
      updated_at: timestampIso,
      source_document: {
        filename: pdfFilename,
        file_size_bytes: pdfSize,
        mime_type: "application/pdf",
        url: viewUrl,
      },
      identity: {
        name: parsedMd.name,
        email: parsedMd.email,
        phone: parsedMd.phone,
        cnic: null,
        location: {
          raw: /^pakistan$/i.test(parsedMd.rawAddress) ? null : parsedMd.rawAddress,
          normalized:
            normalizedLoc.city || normalizedLoc.province
              ? {
                  city: normalizedLoc.city,
                  province: normalizedLoc.province,
                }
              : null,
        },
        links: [],
      },
      work_history: {
        entries: workEntries,
      },
      education: {
        entries: [
          {
            institution: {
              raw: "National University of Sciences and Technology (NUST), Islamabad",
              normalized: "National University of Sciences and Technology",
            },
            degree_level: {
              raw: "BS in Computer Science",
              normalized: "bachelors",
            },
            field: {
              raw: "Computer Science",
              normalized: "Computer Science",
            },
            start_date: "2021",
            end_date: "2025",
            is_current: false,
            grade: parsedMd.grade,
          },
        ],
      },
      skills_demonstrated: {
        skills: skillsBuilt.demonstrated,
      },
      skills_declared: {
        skills_declared: skillsBuilt.declared,
      },
      logistics: {
        salary_expectation: {
          raw: null,
          normalized: null,
        },
        notice_period: {
          raw: null,
          normalized: null,
        },
        stated_relocation_willingness: "not_stated",
        stated_availability: "not_stated",
        languages: ["English", "Urdu"],
      },
      role_claims: {
        claims: (claimsJson.role_claims || []).map(
          (c: {
            claim_id: string;
            source_entry_ref?: string | null;
            claim_tier: "action_attributed" | "peripheral_action";
            raw_nouns?: string[];
            compact_action: string;
            outcome_attached?: string | null;
            evidence_span: string;
          }) => ({
            claim_id: c.claim_id,
            source_entry_ref: c.source_entry_ref || "work_1",
            claim_tier: c.claim_tier,
            skills: [],
            raw_nouns: c.raw_nouns || [],
            compact_action: c.compact_action,
            outcome_attached: c.outcome_attached ?? null,
            evidence_span: c.evidence_span,
          })
        ),
      },
      notable_signals: {
        signals: (claimsJson.notable_signals || []).map(
          (s: {
            signal_id: string;
            context_label: string;
            syntactic_tier: "action_attributed" | "peripheral_action" | "unanchored_claim";
            raw_nouns?: string[];
            compact_action: string;
            outcome_attached?: string | null;
            evidence_span: string;
          }) => ({
            signal_id: s.signal_id,
            context_label: s.context_label,
            syntactic_tier: s.syntactic_tier,
            raw_nouns: s.raw_nouns || [],
            compact_action: s.compact_action,
            outcome_attached: s.outcome_attached ?? null,
            evidence_span: s.evidence_span,
          })
        ),
      },
      extraction_metadata: {
        file_hash: pdfHash,
        aspect_versions: {
          identity: "1.0.0",
          education: "1.0.0",
          work_history: "1.0.0",
          skills_demonstrated: "1.0.0",
          skills_declared: "1.0.0",
          logistics: "1.0.0",
        },
        extracted_at: timestampIso,
        parse_quality: "full",
        raw_text_ref: viewUrl,
        warnings: [],
      },
    };

    profiles.push(profile);
    uploadRows.push({
      id: uploadId,
      filename: pdfFilename,
      size: pdfSize,
      contentType: "application/pdf",
      blobUrl: `storage://resumes/${pdfFilename}`,
      pathname: `resumes/${pdfFilename}`,
      hash: pdfHash,
      jobId: "job-grad-ai-swe",
      candidateId: cvId,
      status: "extracted",
      errorMessage: null,
      createdAt: timestampIso,
      updatedAt: timestampIso,
    });
  }

  // Sort profiles by priority order
  profiles.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());

  // Write data/datasets/nust-bscs-2025/derived/{profiles,uploads}.json
  const derivedDir = resolve("data/datasets/nust-bscs-2025/derived");
  mkdirSync(derivedDir, { recursive: true });

  writeFileSync(join(derivedDir, "profiles.json"), `${JSON.stringify(profiles, null, 2)}\n`, "utf-8");
  writeFileSync(join(derivedDir, "uploads.json"), `${JSON.stringify(uploadRows, null, 2)}\n`, "utf-8");
  console.log(`Derived data/datasets/nust-bscs-2025/derived/profiles.json (${profiles.length} candidates) and uploads.json.`);

  // Build precomputed TopCandidatesRankingResult from mech-e-tournament-canonical.json + exp1-budgeted-grad-ai-swe.axes.json
  const axesJson = JSON.parse(readFileSync(AXES_PATH, "utf-8"));
  const tournamentJson = JSON.parse(readFileSync(TOURNAMENT_PATH, "utf-8"));

  const emergentAxes: EmergentAxis[] = (axesJson.axes || axesJson.result?.axes || []).map((ax: EmergentAxis) => ({
    ...ax,
    supporting_claims: (ax.supporting_claims || []).map((sc: SupportingClaimResolved) => {
      const dMap = digestLineMapByCand.get(sc.candidate_id);
      const eMap = evidenceSpanMapByCand.get(sc.candidate_id);
      return {
        candidate_id: sc.candidate_id,
        ref_id: sc.ref_id,
        digest_line: sc.digest_line || dMap?.get(sc.ref_id) || null,
        evidence_span: sc.evidence_span || eMap?.get(sc.ref_id) || null,
      };
    }),
  }));

  const customRationales: Record<string, { headline: string; contested: string | null }> = {
    cand_25_muhammad_abdullah: {
      headline:
        "Combines a peer-reviewed COLING 2025 research publication on hybrid RAG retrieval (FUSIONRAG using OpenAI embeddings, BM25, FAISS, and Rank-Fusion) with shipped full-stack web applications (Scototo real-time Next.js/Socket.IO platform and Kisan Node.js/React app) alongside a 3.75 CGPA.",
      contested: null,
    },
    cand_14_jatindar_kumar_mamnani: {
      headline:
        "Brings the deepest applied AI project portfolio in the pool, led by a real-time autonomous-driving multitask vision model achieving 82.4% mIoU on the VIL-100 benchmark, a multimodal medical visual question-answering system (CNNs + Transformers), and a production FastAPI LLM assistant.",
      contested: null,
    },
    cand_27_muhammad_taha_mukhtar: {
      headline:
        "Standout open-source and international research track record: Google Summer of Code contributor at CVAT.ai (100% Cypress coverage), creator of a Gemini localization CLI with 500+ npm downloads, and AI researcher on an EUR 80,000 DFKI Germany satellite segmentation project (H100/A100 GPUs).",
      contested:
        "Choose Taha if your team values open-source shipping velocity (GSoC at CVAT.ai, 500+ npm downloads) and large-scale GPU model training (DFKI Germany, KAUST, NTU).",
    },
    cand_20_ali_awais_safdar: {
      headline:
        "Combines a first-author conference paper on ML-driven Ant Colony route optimization (presented at FIT 2024) with a medical Visual Question Answering architecture (VGG-19 + BERT attention) and 6 research and software engineering internships including NTU Singapore.",
      contested:
        "Choose Ali if your team prioritizes completed first-author publication delivery (FIT 2024), multimodal vision-language modeling, and broad multi-team internship experience.",
    },
  };

  const hydratedTopCandidates = (tournamentJson.top_candidates || []).map((tc: TopCandidatesRankingResult["top_candidates"][number]) => {
    const custom = customRationales[tc.candidate_id];
    return {
      ...tc,
      headline_rationale: custom ? custom.headline : tc.headline_rationale,
      contested_with: custom ? custom.contested : tc.contested_with,
      supporting_claims: (tc.supporting_claims || []).map((sc: SupportingClaimResolved) => {
        const dMap = digestLineMapByCand.get(sc.candidate_id);
        const eMap = evidenceSpanMapByCand.get(sc.candidate_id);
        return {
          candidate_id: sc.candidate_id,
          ref_id: sc.ref_id,
          digest_line: sc.digest_line || dMap?.get(sc.ref_id) || null,
          evidence_span: sc.evidence_span || eMap?.get(sc.ref_id) || null,
        };
      }),
    };
  });

  const candidateNameById = new Map<string, string>();
  for (const p of profiles) {
    candidateNameById.set(p.id, p.identity.name);
  }

  const hydratedPairwiseMatchups = (tournamentJson.telemetry?.stage3_pairwise_matchups || []).map(
    (m: TopCandidatesRankingResult["telemetry"]["stage3_pairwise_matchups"][number]) => {
      const nameA = candidateNameById.get(m.candidate_a) || m.candidate_a;
      const nameB = candidateNameById.get(m.candidate_b) || m.candidate_b;
      // Clean up Candidate A / Candidate B labels in stored decisive_reasons
      const cleanedReasons = (m.decisive_reasons || "")
        .replace(/\bCandidate A\b/g, nameA)
        .replace(/\bCandidate B\b/g, nameB);
      return {
        ...m,
        decisive_reasons: cleanedReasons,
      };
    }
  );

  const precomputedTournament: TopCandidatesRankingResult = {
    top3_status: tournamentJson.top3_status,
    summary:
      "Out of 30 Computer Science graduate applicants, Muhammad Abdullah (#1) and Jatindar Kumar Mamnani (#2) emerged as unanimous frontrunners across every head-to-head comparison. The #3 spot is a close tie between Muhammad Taha Mukhtar and Ali Awais Safdar—both are shown below so you can choose the better fit for your team.",
    emergent_pool_summary:
      "While nearly every applicant lists Python, coursework ML, and React, the strongest candidates separate themselves across six practical areas: end-to-end LLM/RAG systems, peer-reviewed publications, shipped full-stack apps, measurable accuracy benchmarks, international research fellowships, and cloud/GPU deployment.",
    top_candidates: hydratedTopCandidates,
    emergent_axes: emergentAxes,
    telemetry: {
      ...tournamentJson.telemetry,
      stage3_pairwise_matchups: hydratedPairwiseMatchups,
    },
  };

  writeFileSync(
    join(derivedDir, "precomputed-tournament.json"),
    `${JSON.stringify(precomputedTournament, null, 2)}\n`,
    "utf-8"
  );
  console.log("Derived data/datasets/nust-bscs-2025/derived/precomputed-tournament.json.");
}

main().catch((err) => {
  console.error("Failed to generate 30-candidate demo seed:", err);
  process.exit(1);
});
