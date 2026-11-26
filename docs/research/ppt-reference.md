# Presentation Reference & Slide Briefs

> **Navigation**: [`/docs/research/README.md`](/docs/research/README.md) | [`06-comparative-results.md`](/docs/research/top-candidates/06-comparative-results.md) | [`06.1-citation-hydration-audit.md`](/docs/research/top-candidates/06.1-citation-hydration-audit.md) | [`06.2-top3-tournament-attention-and-bias-audit.md`](/docs/research/top-candidates/06.2-top3-tournament-attention-and-bias-audit.md) | [`generate-presentation.py`](/scripts/generate-presentation.py)

---

## Scenario 1 (2 Slides: Scenario + Intro Definition)

### Slide 1: The 700-Applicant Scenario
* **Setting**: Imagine you are a freelancer or independent recruiter who landed a big project, posted the role on LinkedIn, received 700 applicants across fragmented channels (LinkedIn, WhatsApp, email), and need to pick the Top 3.
* **Market Reality in Pakistan**: Independent recruiters and SMBs hire without an intelligent ATS and cannot pay upfront subscription fees or run a company-wide migration.
* **Local Incumbent Gap**: Platforms like Rozee only screen candidates already posted inside Rozee's own closed database; Hireflow works on any resume a recruiter already has (PDF/DOCX/TXT), providing unbounded accessibility and zero lock-in.

### Slide 2: What Hireflow Is — Not a Black Box
* **Core Overview**: Each uploaded resume is parsed once into a structured profile and matched against custom job requirements.
* **Why Not a Single Score**: A single black-box accept/reject score is built for ranking thousands of candidates from one shared job-board pool, not the few hundred applicants an independent recruiter screens from scattered sources.
* **Evidentiary Transparency**: Hireflow shows every requirement with an epistemic status (`confirmed`, `inferred`, `ambiguous`, `contradicted`, or `not_stated`) backed by the literal resume quote. The recruiter makes the final call while moving through hundreds of candidates quickly.
* **Instant Pool Brackets**: Deterministic filters show immediately how many candidates fall into each experience, salary, or city bracket before reading a single resume.

---

## Advantages (2 Slides)

### Slide 1: Pay-on-Compute Economics
* **Raw Compute Baseline**: Pay-on-compute pattern at `~$1 per 1,000 CVs` raw ingestion cost.
* **No Monthly Subscription**: Targets one-off and intermittent users who cannot exhaust a full monthly ATS subscription.
* **Zero Gatekeeping**: One-off batch payments keep every feature unlocked from day one with no upfront retainers.

### Slide 2: Pay for Resources, Never for Services
* **Parse-Once, Query-Many for Free**: You pay only for ingestion compute, not recurring software availability.
* **Forever-Free Deterministic Triage**: Deterministic queries, requirement toggling (`Hard` / `Soft` / `Excluded`), epistemic queue tabs, and range-bracket filters are served directly from PostgreSQL JSONB with zero LLM calls.

---

## Scenario 2 (1 Slide: Enterprise Discovery — TrueID)

* **Expanding the Idea to a Startup / Enterprise Context**:
  * Met with the Product Manager at **TrueID** (providing fingerprint identification/authentication services to large enterprises such as JazzCash and NADRA).
  * **The Reality Check**: They liked the evidentiary transparency, but told us directly that hiring teams are busy — they do not even want to press requirement toggle buttons or drag bracket sliders, and want the **Top 3 candidates in a single click**.

---

## Comparison with Web / Claude Drag-and-Drop

Why recruiters should not just drag and drop raw PDFs into ChatGPT or Claude web chat:
1. **Higher Accuracy (Attention & Bias Control)**: Protects against positional attention collapse and pairwise recency bias (see `Axes` and `Tournament / Ranking` sections).
2. **Evidentiary Transparency**: Separates `[action]` ownership from `[peripheral]` claims and links every citation to $O(1)$ verbatim database quotes.
3. **Cost & Context Reduction**: 5.00x smaller candidate context (`19,957t` $\rightarrow$ `3,989t` on 30 CVs) and 2.76x cheaper Stage 1 queries.
4. **Results One Click Away**: Combines Stage 0 deterministic knockout gates with automated emergent axis discovery and tournament ranking — no manual prompt engineering.
5. **Persistent Asset vs. Ephemeral Chat**: Web chat is ephemeral, suffers from lossy context compaction, and exists only inside a single thread; Hireflow persists structured PostgreSQL JSONB profiles for team triage and repeatable filtering.

---

## Extraction (6 Slides)

### 1. Raw-to-Uncapped Ratio (2.55x | 4.10x | 17.86x) — Propositional De-Noising vs. Summarization

* **What We Do at Ingestion**:
  * Instead of lossy 1-line prose summarization (Mechanism D, which drops 70–80% of details blind to future jobs), Mechanism E performs **propositional de-noising**: stripping layout headers, contact blocks, grammatical scaffolding, and generic duty clichés while extracting every concrete claim into a compact structured tuple:
    `[claim_id:syntactic_tier] skills, raw_nouns -> compact_action | outcome_attached`
* **Measured Compression ($N = 30$ NUST BSCS Graduate CVs, [`bench/01-extraction/n30/summary.md`](/docs/research/top-candidates/bench/01-extraction/n30/summary.md))**:
  * **Raw Resume Tokens**: Min **217** | Median **639.5** | Max **837**
  * **Uncapped Digest Tokens**: Min **14** | Median **144.5** | Max **241**
  * **Raw-to-Uncapped Compression Ratio**:
    * **4.10x (Median)**: Strips **~75.6%** of raw document tokens on a typical resume without dropping technical substance.
    * **2.55x (Min, `cand_16` — 3.05x in 10-CV pilot on `cand_01`)**: Dense, multi-role resumes compress conservatively so every distinct system and metric is preserved.
    * **17.86x (Max, `cand_02`)**: Sparse resumes with only education and no concrete project/work claims (`250` raw tokens $\rightarrow$ `14` header tokens) collapse down to their true signal density.
* **PPT Takeaway**:
  * Our token footprint scales strictly with **verifiable factual density**, not resume wordiness or formatting bloat.

---

### 2. Claim & Signal Retention — 97.4% Fact Preservation Under the 200-Token Cap

* **Answering the Core Skeptic Question**: *"Does 4.1x compression or a 200-token ceiling throw away decisive candidate achievements?"*
* **Empirical Retention ($N = 30$, 116 Total Concrete Claims & Non-Work Spikes)**:
  * **113 / 116 (97.4%) total claims and spikes retained** under the strict 200-token budget (`32 / 32 = 100.0%` in the 10-CV baseline).
  * **27 of 30 CVs (90.0%) required zero budget cuts**: Their complete uncapped digests naturally landed $\le 200$ tokens (budgeted digest median: **143.5 tokens**, max: **198 tokens**).
  * **Deterministic Priority Budgeting on the 3 Outlier CVs (`cand_12`, `cand_16`, `cand_20`)**: When an uncapped profile exceeds 200 tokens (up to 241t), TypeScript ranks items deterministically—preserving outcome-bearing metrics, `[action_attributed]` ownership, and recent work claims first—dropping only 3 secondary non-work signals across all 30 candidates.
* **Two-Layer Filler Safety Net (`18` Unanchored Claims + `1` Duplicate Signal Auto-Dropped)**:
  * **Layer 1 (Prompt Admission Gate)**: Instructs the extractor to ignore vague corporate rhetoric lacking a concrete system, mechanism, or metric.
  * **Layer 2 (TypeScript Safety Net in [`candidateExtractionService.ts`](/src/lib/extraction/pipeline/candidateExtractionService.ts))**: Programmatically drops any emitted claim where `skills === 0`, `raw_nouns === 0`, and `outcome_attached === null` (**18 filler claims stripped** across 30 CVs, **4** in the 10-CV run), plus any `notable_signal` whose source lines duplicate a work claim or merely restate degree/university without honors (**1 duplicate dropped**).

---

### 3. The Qualitative Extraction Example (`cand_08`) — Defeating AI Resume Inflation

* **What the Candidate Wrote on the Raw PDF ([`cand_08_muhammad_rouhan_faisal.md`](/data/datasets/nust-bscs-2025/derived/cvs/cand_08_muhammad_rouhan_faisal.md))**:
  > *"Assisted a 4-person team in developing a web application that simplifies the tender/procurement process, potentially reducing processing time by 60%. Contributed to the development of the front-end user interface using ReactJS..."*
* **How the Raw CV Baseline Got Fooled ([`raw-grad-ai-swe.axes.md`](/docs/research/top-candidates/bench/02-axes-discovery/n10/raw-grad-ai-swe.axes.md))**:
  * Reading the raw prose, the LLM latched onto the number `"60% processing-time reduction"` and enshrined it as a **top-tier `Strong` benchmark** on `axis_4: Measured Impact & Validation` (*"approximately 98% model accuracy, around 60% processing-time reduction, or 100 users"*).
  * It failed to notice that the candidate was an **intern** who merely **assisted** a team on an app that **potentially** reduced processing time.
* **How Mechanism E Handled the Exact Same Resume ([`cand_08_muhammad_rouhan_faisal.claims.json`](/data/datasets/nust-bscs-2025/snapshots/claims/cand_08_muhammad_rouhan_faisal.claims.json))**:
  ```text
  work_2: Intern @ Cosmotech (2024-2024, 0.3y internship)
    [c2:peripheral] ReactJS, 4-person team -> supported tender procurement application | potentially -60% processing time
  spikes:
    [s3:action] Project: MongoDB, Express, Node.js -> built Chat Application real-time messenger | 100 concurrent users
  ```
  * By isolating the internship tenure (`0.3y internship`), tagging passive participation as `[c2:peripheral]`, and preserving the qualifier `"potentially -60% processing time"`, Mechanism E **refused to promote `[c2:peripheral]` as a Strong benchmark** in both the 10-CV and 30-CV runs—citing only his verified `[s3:action] 100 concurrent users` build.

---

### 4. Pointer Storage & $O(1)$ Hydration Design — Keeping Verbatim Evidence Out of the Prompt

* **Why We Separate Pointers from Verbatim Quotes at Ingestion**:
  * Verbatim resume evidence sentences (`evidence_span`, median **233.5 tokens**, max **425 tokens**) are **1.60x to 3.14x larger** than compact Mechanism E digests (`Evidence-to-Uncapped Ratio`).
  * Instead of stuffing raw sentences into ranking prompts or asking the ranking LLM to re-quote PDFs from memory, each extracted claim stores only a lightweight pointer ID (`[c1]`, `[s1]`) mapped to exact numbered source lines (`evidence_lines: ["L18", "L19"]`) in PostgreSQL JSONB.
* **Constant-Time UI Grounding Without Fuzzy PDF Search**:
  * When Stage 1 or Stage 3 cites `[cand_01:s1]`, TypeScript resolves the pointer in **$O(1)$ database key lookup** at zero token cost to render the exact word-for-word resume sentence, replacing fragile fuzzy substring matching across raw PDFs.
  * See **Axes ### 4** below (and [`06.1-citation-hydration-audit.md`](/docs/research/top-candidates/06.1-citation-hydration-audit.md)) for the full Stage 1 head-to-head citation accuracy and hallucination audit (**49 / 49 = 100.0%** pointer grounding vs. **85.0% canonical / 93.2% combined** raw free-text quoting).

---

### 5. Head-to-Head Baseline Comparison with Raw CVs ($N = 10$ and $N = 30$)

* **Pool-Scale Benchmark Scoreboard ([`06-comparative-results.md`](/docs/research/top-candidates/06-comparative-results.md), Section 2)**:

| Metric | 10 CVs: Raw (`raw-grad-ai-swe`) | 10 CVs: Mechanism E (`exp1-budgeted`) | 30 CVs: Raw (`raw-grad-ai-swe`) | 30 CVs: Mechanism E (`exp1-budgeted`) | 30-CV Advantage (Mechanism E vs. Raw) |
|---|---:|---:|---:|---:|---|
| **Candidate Pool Tokens in Prompt** | 5,836 tokens | 1,197 tokens | 19,957 tokens | **3,989 tokens** | **5.00x smaller (-80.0%)** |
| **Stage 1 API Input Tokens** | 8,365 tokens | 3,353 tokens | 23,930 tokens | **6,909 tokens** | **3.46x smaller (-71.1%)** |
| **Stage 1 Total Provider Tokens** | 11,312 tokens | 5,155 tokens | 26,566 tokens | **9,641 tokens** | **2.76x cheaper (-63.7%)** |
| **Claims Retained (@ 200t Cap)** | N/A (unstructured) | 32 / 32 (100.0%) | N/A (unstructured) | **113 / 116 (97.4%)** | **27/30 CVs had 0 budget cuts** |
| **Unanchored Filler Stripped** | 0 (kept in prompt) | 4 stripped | 0 (kept in prompt) | **18 stripped** | **Purges boilerplate before ranking** |
| **Verified Citations (Canonical)** | — | 19 / 19 (100.0%) | 17 / 20 (85.0% free-text) | **24 / 24 (100.0% $O(1)$ pointer)** | **Eliminates 10% hallucination rate** |
| **Verified Citations (Inside-Out)** | — | — | 24 / 24 (100.0% free-text) | **25 / 25 (100.0% $O(1)$ pointer)** | **49 / 49 (100.0%) combined grounding** |

---

### 6. Query-Time Cost + Extraction Latency — "Parse-Once, Query-Many for Free"

* **One-Time Ingestion Cost ("Parse-Once" at Upload)**:
  * **Extraction Latency**: Averages **26,305 ms (~26.3 s)** per CV across the 30-CV benchmark (**22,799 ms / ~22.8 s** on the 10-CV baseline), using ~6,900 input tokens and ~3,200 structured output tokens per resume (~$0.0015–$0.002/CV on Flash-class models).
  * **Why We Pay This Upfront**: A single unified structured-output call populates all 7 core profile aspects (`identity`, `work_history`, `education`, `skills_demonstrated`, `skills_declared`, `logistics`, `extraction_metadata`) plus `role_claims` (`[action]` vs. `[peripheral]`), `notable_signals`, canonical catalog normalizations, and line-mapped `evidence_span` pointers.
* **Zero-Cost Post-Ingestion & Query-Time Payoff ("Query-Many for Free")**:
  * **$0 & 0 ms Deterministic Screening**: Evaluating job requirements, toggling criteria between `Hard` and `Soft`, switching epistemic tabs (`Confirmed`, `2nd Look`, `Contradicted`), and adjusting pool distribution sliders (experience, salary, city, university) execute in memory over PostgreSQL JSONB with **zero LLM calls**.
  * **$0 & 0 ms Digest Serialization**: At ranking time, [`serializeCandidateDigest.ts`](/src/lib/extraction/digest/serializeCandidateDigest.ts) compiles each candidate's ~143-token pointer digest deterministically in TypeScript with **zero LLM summarization overhead**.
  * **2.76x Cheaper Comparative Queries**: Because candidate context shrinks 5.00x (`19,957t` $\rightarrow$ `3,989t`), every Stage 1 emergent axis discovery and Stage 2/3 tournament run operates at a fraction of raw-CV token cost and latency—making flat per-job batch pricing (**PKR 1,500–2,500 per job for up to 250 CVs**) profitable at **85%+ gross margin**.

---

## Axes (5 Slides)

### 1. Emergent Pool-Relative Axes vs. Rigid Knockout Filters — Discovering the Unstated Yardstick

* **Why Job Requirements Alone Cannot Pick the Top 3**:
  * Standard job requirements (`BSc CS`, `Python`, `0–1 yrs experience`) are **minimum threshold knockout gates**, not excellence differentiators.
  * When 30 NUST BSCS graduates all pass the baseline requirements, a rigid ATS treats them as identical—missing the unstated comparative signals that actually drive hiring decisions (`COLING 2025 RAG publication`, `€80k DAAD/DFKI H100 research`, `82.4% mIoU autonomous-driving model`, `GSoC CVAT open-source commits`, `+75% user retention`).
* **Why Fixed Tag Taxonomies (Mechanism A) & Pool Histograms (Mechanism B) Fail**:
  * Pre-engineered enums (`employer_archetype`) cannot anticipate open-world project spikes, while separate pool histograms destroy candidate-level joint context (showing `"DFKI"` in employers and `"PyTorch"` in skills without knowing whether the candidate built a production model or did a 4-week administrative stint).
* **How Stage 1 Emergent Axis Discovery Works ([`exp1-budgeted-grad-ai-swe.axes.md`](/docs/research/top-candidates/bench/02-axes-discovery/n30/exp1-budgeted-grad-ai-swe.axes.md))**:
  * Places all 30 candidates' ~143-token pointer digests (**3,989 tokens total**) into a single prompt alongside the job spec to discover **5 pool-relative differentiating axes** with explicit prevalence and `Strong` vs. `Moderate` rubrics:
    1. **`axis_1: Research-Grade AI Evidence`** (`7/30` candidates — peer-reviewed FIT 2024 / IJCA papers, `€80k` DAAD-funded DFKI segmentation research, `500+` download Gemini CLI).
    2. **`axis_2: Multimodal Model-Building Depth`** (`9/30` candidates — `82.4% mIoU` autonomous driving on VIL-100, CNN+Transformer medical VQA, `82.7%` ResNet50 emotion recognition).
    3. **`axis_3: RAG Retrieval Architecture`** (`4/30` candidates — separates end-to-end `OpenAI embeddings + BM25 + FAISS + Rank-Fusion` pipelines from basic ChatGPT API wrappers).
    4. **`axis_4: Quantified Product Impact`** (`6/30` candidates — `+75% user retention`, `-25% onboarding time`, `+70% engagement`, `100+ daily users`, `100 concurrent users`).
    5. **`axis_5: Real-Time Full-Stack Architecture`** (`8/30` candidates — multi-layer apps combining persistence, JWT auth, and live `WebSockets`, `Socket.IO`, or `WebRTC` communication).

---

### 2. Positional Bias Immunization — The 8/7/7/8 `inside-out` Permutation Experiment ($N = 30$)

* **Experimental Setup ([`06-comparative-results.md`](/docs/research/top-candidates/06-comparative-results.md), Section 3)**:
  * To test whether compressing 30 CVs from ~20k raw tokens down to ~3.9k digest tokens mitigates the LLM **"Lost in the Middle"** effect, we ran Stage 1 Axis Discovery across two adversarial candidate orderings in [`bench/02-axes-discovery/n30`](/docs/research/top-candidates/bench/02-axes-discovery/n30):
    * **`canonical` Order (`1..30`)**: Outer-16 cohort (`cand_01..08` + `cand_23..30`) at the top and bottom prompt edges; Middle-14 cohort (`cand_09..22`) buried in the middle.
    * **`inside-out` Order (`[9..15] + [1..8, 23..30] + [16..22]`)**: Middle-14 moved to the outer edges (`positions 1..7` and `24..30`); Outer-16 buried together in the middle 16 slots (`positions 8..23`).
* **Head-to-Head Positional Stability Results ($N = 30$)**:

| Positional Stability Metric | Full Raw CVs (`raw` Canonical vs. Inside-Out) | Mechanism E (`exp1-budgeted` Canonical vs. Inside-Out) | PPT Verdict |
|---|---|---|---|
| **Outer-16 Cohort (`cand_01..08, 23..30`) Citation Share** | **62.5%** (at edges) $\rightarrow$ **52.0%** (in middle) | **66.7%** (at edges) $\rightarrow$ **64.0%** (in middle) | **Mechanism E is 3.9x more position-invariant** (`2.7%` vs. `10.5%` swing) |
| **Middle-14 Cohort (`cand_09..22`) Citation Share** | **37.5%** (in middle) $\rightarrow$ **48.0%** (at edges) | **33.3%** (in middle) $\rightarrow$ **36.0%** (at edges) | Raw CVs over-index on whichever cohort sits at the prompt edges |
| **Whole-Axis Survival Under Permutation** | **Fails**: `Quantified Model Performance` axis **vanishes** when `cand_06` & `cand_30` move to the middle; new bottom-edge CVs (`cand_16..18`) jump from `1` to `4` citations | **Passes**: All core technical axes (*Multimodal ML*, *RAG Architecture*, *Quantified Product Impact*, *Research Output*) survive in both orders | Raw 21k-token prompt loses entire axes when anchor CVs move to the middle |
| **Bottom-Edge Anchor Survival (`cand_30_wahaj_ahmad_butt`)** | **2 citations** (at pos #30) $\rightarrow$ **0 citations** (at pos #23, **100% lost**) | **3 citations** (at pos #30) $\rightarrow$ **2 citations** (at pos #23, `[s1]` & `[s4]` retained) | Mechanism E preserves `cand_30` even when buried in slot #23 |
| **`Quantified Product Impact` Citation Set Overlap** | N/A (axis structure shifted across runs) | **5 / 5 (100.0% exact match)**: `[cand_11:c1, c2, c3]`, `[cand_29:c2]`, `[cand_08:s3]` in the exact same order | Zero citation drift across permutation |
| **`Research / Publications` Core Candidate Overlap** | 4 / 5 candidates (`80.0%`) | **100.0% candidate overlap** (`cand_01`, `cand_20`, `cand_27` cited in both orders) | High-signal research spikes are never lost in the middle |

---

### 3. Syntactic Ownership in Axis Rubrics (`[action]` vs. `[peripheral]`) — Stopping Rubric Corruption

* **Why Ownership Tiers Matter During Axis Discovery**:
  * When an LLM reads raw resumes, passive exposure or assisted intern claims corrupt the scoring thresholds used to judge the entire pool. Mechanism E embeds `[action]` and `[peripheral]` tags directly into Stage 1 rubric definitions.
* **Smoking Gun 1 — Separating Lead Builders from Contributors on the Exact Same System (`FusionRAG`)**:
  * Two candidates in our 30-CV pool (`cand_25_muhammad_abdullah` and `cand_08_muhammad_rouhan_faisal`) worked on NUST's `FusionRAG` regulatory retrieval system (`OpenAI embeddings, BM25, FAISS, Rank-Fusion`):
    * **`cand_25` (`[cand_25:s2:action]`)**: *"Published at COLING 2025. Developed FUSIONRAG..."* $\rightarrow$ Anchors the **`Strong`** rubric tier of `axis_3: RAG Retrieval Architecture`.
    * **`cand_08` (`[cand_08:s4:peripheral]`)**: *"Contributed to the development of FusionRAG..."* $\rightarrow$ Explicitly capped by the discovered Stage 1 rubric at **`Moderate` at most**: *"peripheral contribution [peripheral] to a technically specified RAG pipeline such as embeddings/BM25/FAISS... is only moderate at most."*
* **Smoking Gun 2 — Blocking Inflated Intern Claims from Becoming Pool Benchmarks (`cand_08` Cosmotech)**:
  * Raw mode enshrined `cand_08`'s assisted internship claim (`"potentially reducing processing time by 60%"`) as a top-tier `Strong` benchmark, whereas Mechanism E's `[c2:peripheral]` tag blocked it in both 10-CV and 30-CV runs—anchoring `Quantified Product Impact` strictly on verified `[action]` outcomes (`+75% retention`, `+70% engagement`, `100+ daily users`).

---

### 4. Stage 1 Citation Accuracy & Hallucination Audit ($N = 30$) — 100% $O(1)$ Grounding vs. 10% Hallucination

* **How Stage 1 Citations Resolve to Verbatim Resume Proof ([`06.1-citation-hydration-audit.md`](/docs/research/top-candidates/06.1-citation-hydration-audit.md))**:
  * When Stage 1 proposes an axis, it cites candidates via structured pointers (`[cand_01:s1]`, `[cand_27:c1]`). TypeScript resolves each pointer in **$O(1)$ database lookup** against PostgreSQL JSONB to render the exact word-for-word resume sentence (`evidence_span`) in the UI—saving the **1.60x–3.14x token overhead** of raw evidence spans.
* **Why We Audited Natural Free-Text Quotes in Raw Mode**:
  * Initially, asking Raw Mode to guess artificial database tags (`work_1`, `c1`) caused a misleading **95.9% syntax failure rate** (`47/49` broken tags, plus 1 false pass on `cand_16:header` with `evidence_span: null`).
  * Removing code tags and allowing Raw Mode to cite via **direct verbatim quotes or paraphrases** measured the LLM's true capability on raw text: **85.0% factual accuracy in Canonical (`17/20`) and 93.2% combined (`41/44`), with 88.6% (`39/44`) exact word-for-word matches**.
* **Headline Citation Verification Comparison ($N = 30$)**:

| Citation Verification Metric | Free-Text Quotes (Canonical, $N=20$) | Free-Text Quotes (Inside-Out, $N=24$) | Free-Text Quotes Combined ($N=44$) | Structured Mechanism E ($N=49$) | Practical Significance |
|---|:---:|:---:|:---:|:---:|---|
| **Exact Verbatim Quotes** | **16 / 20** (80.0%) | **23 / 24** (95.8%) | **39 / 44** (88.6%) | **49 / 49** (100.0%) | Mechanism E guarantees word-for-word database grounding on 100% of citations |
| **Accurate Paraphrases** | **1 / 20** (5.0%) | **1 / 24** (4.2%) | **2 / 44** (4.5%) | **0 / 49** (0.0%) | Mechanism E never paraphrases; it links directly to stored verbatim sentences |
| **Minor Rewording / Truncation** | **1 / 20** (5.0%) | **0 / 24** (0.0%) | **1 / 44** (2.3%) | **0 / 49** (0.0%) | Free text inserts ellipses (`...`), breaking automated PDF substring highlighting |
| **True Hallucination / Contamination** | **2 / 20** (10.0%) | **0 / 24** (0.0%) | **2 / 44** (4.5%) | **0 / 49** (0.0%) | Raw mode mixes achievements across candidates in 21k-token prompts |
| **Overall Factual Accuracy** | **17 / 20** (85.0%) | **24 / 24** (100.0%) | **41 / 44** (93.2%) | **49 / 49** (100.0%) | Mechanism E delivers 100% verified auditability with 0 warnings |
| **UI Verification Speed** | Slow (fuzzy PDF search) | Slow (fuzzy PDF search) | Slow (fuzzy PDF search) | **Instant ($O(1)$ ID lookup)** | Constant-time database key resolution vs. full-document string matching |

* **Three Concrete Raw-Mode Citation Failure Case Studies**:
  1. **Cross-Candidate Attribution Contamination (`cand_01` $\rightarrow$ `cand_20`, True Hallucination)**:
     * On `axis_1: Published Research Depth`, the Raw CV LLM quoted `cand_20_ali_awais_safdar`: *"Authored a research paper focusing on integrating machine learning techniques with Ant Colony Optimization (ACO)... **Presented the paper at the FIT 2024 Conference.**"*
     * `cand_20` never presented at FIT 2024—that conference presentation belonged to **`cand_01_muhammad_khizer_tariq`** (19 candidates away in the prompt).
  2. **Multi-Bullet Quote Splicing (`cand_11_muhammad_ahad_sajjad`, Distortion)**:
     * On `axis_3: Measured Applied Outcomes`, the LLM stitched two disconnected bullet points from `cand_11`'s Reviva role (`+75% retention` and `-25% onboarding time`) into a single continuous quote block that does not exist contiguously in the PDF.
  3. **Sentence Rewriting & Ellipsis Insertion (`cand_21_prithvi_raj`, Distortion)**:
     * On `axis_2: End-to-End System Complexity`, the LLM altered sentence structure and inserted `...` across two separate bullets on his Notion-clone project while labeling the citation a `direct_quote`.

---

### 5. 5.00x Context Compression & 2.76x Stage 1 Token Savings — Breaking the Upload Ceiling

* **Stage 1 Token & Cost Footprint ($N = 10$ and $N = 30$)**:
  * **Candidate Pool Tokens**: **19,957 tokens (30 Raw CVs)** $\rightarrow$ **3,989 tokens (30 Mechanism E Digests)** = **5.00x smaller (-80.0%)** (`5,836t` $\rightarrow$ `1,197t` on 10 CVs).
  * **Stage 1 API Input Tokens**: **23,930 tokens** $\rightarrow$ **6,909 tokens** = **3.46x smaller (-71.1%)**.
  * **Stage 1 Total Provider Tokens**: **26,566 tokens** $\rightarrow$ **9,641 tokens** = **2.76x cheaper (-63.7%)**, while cutting Stage 1 discovery latency from **33.1 s to 28.1 s**.
* **PPT Takeaway (Why Web/Claude Drag-and-Drop Cannot Scale to Real Hiring Pools)**:
  * Dragging 80–100 raw resumes into a chat window requires **120,000+ tokens**—hitting file upload limits, triggering lossy context compaction, and causing severe middle-of-prompt attention collapse.
  * At ~133–143 tokens per digest, Mechanism E fits **80 viable candidates into ~11,000 tokens**, keeping the entire contender pool inside the LLM's high-attention window for comparative axis discovery.

---

## Tournament / Ranking (3 Slides)

> **Source Telemetry**: [`06.2-top3-tournament-attention-and-bias-audit.md`](/docs/research/top-candidates/06.2-top3-tournament-attention-and-bias-audit.md) | [`comparative-summary.json`](/docs/research/top-candidates/bench/03-ranking-tournament/n30/comparative-summary.json)

### Non-Technical Pitch Guide (Moved from `06.2`)

If you are pitching this to judges, founders, or recruiters, **do not lead with formulas**. Lead with the three real-world hiring failures we caught and fixed on 30 real graduate resumes:

1. **The "Middle of the Pile" Problem (Attention)**:
   * **What happens in normal AI**: When you drop 30 full resumes into an AI at once (~20 pages of text), it acts like a tired human reader: it remembers the first few and last few resumes, and **skims the middle**.
   * **What we proved**: We gave standard AI the exact same 30 resumes twice, simply shuffling who sat in the middle vs. the edges.
     * **Standard AI broke its own Top 3**: A top candidate (**Jatindar**, `cand_14`, who built an 82.4%-accurate self-driving vision model) was **#3 (Hired)** in the first pile, but **dropped to #6 (Rejected)** when shuffled! Meanwhile, another candidate (**Ali**, `cand_20`) jumped into **#3** simply because his resume landed near the very bottom of the pile (28th out of 30).
     * **Even summarizing all 30 resumes first isn't enough**: When we gave the AI 30 short resume summaries in one list (`digest-single-pass`), it fixed the Top 3, **but still got sloppy on Ranks #5–#8** — nearly half of the runners-up changed when shuffled, and it completely forgot the pool's #1 product-impact builder (**Ahad**, `cand_11`, who boosted user retention by 75%).
   * **How we fixed it**: Instead of judging 30 people at once, our system runs **qualifying heats of 8 candidates** (keeping the top 4 from each group of 8 so no true Top 3 candidate can ever be knocked out by a tough group), and then **reloads the full, original resumes for the final 8 finalists**.
     * **Tangible result**: Shuffling the pile had **zero effect on our Top 3 (3/3 identical winners)**, and **Ahad (`cand_11`) reached the Final 8 in 100% of runs** — where reading his full resume revealed his metrics came from UI/UX design rather than ML engineering, placing him at exact **#8 every single time**.

2. **The "Whoever Goes Second Wins" Problem (Biasedness)**:
   * **What happens in normal AI**: Even in small groups of 8 or head-to-head matchups of 2 candidates, AI has a massive hidden **recency bias** — it favors whichever candidate it reads *last*.
   * **Three headline numbers from our test**:
     1. **Flipping a group of 8 upside down changes nearly half the rankings (`47.8%`)**: Across 92 evaluations in groups of 8, simply reversing the list (`1..8` vs. `8..1`) caused **44 out of 92 rankings to shift**, and caught **8 separate cases** where a candidate who was **Cut (#5 or #6)** in one order became a **Winner (#3 or #4)** in the reverse order! By running every group **Forward AND Backward** and averaging the two, we cancel this unfairness completely.
     2. **Rotating the 8 finalists changes 87.5% of their ranks by 1–2 spots**: Even on full resumes for the Top 8, **14 out of 16 finalist evaluations shifted by 1–2 ranks** depending on whether their resume was read early, middle, or late. Rotating every finalist through 4 balanced positions smooths this out completely.
     3. **In close head-to-head matchups (`A vs. B`), 100% of AI flip-flops pick the SECOND candidate**: We ran 20 head-to-head finalist matchups both ways (`A vs. B` and `B vs. A`). In 5 out of 20 pairs, the AI contradicted itself when we swapped the order — and **in 5 out of 5 (100%) of those flips, the AI picked whichever candidate was listed SECOND (`Candidate B`)**!
        * Read Taha first, Ali second $\rightarrow$ AI picks **Ali**.
        * Read Ali first, Taha second $\rightarrow$ AI picks **Taha**.

3. **The Recruiter Payoff: "Confident" vs. "Contested" Top 3**:
   * A normal AI runs a comparison once and gives you a fake "confident" winner that was actually decided by who was listed second.
   * Because our tournament tests every finalist pair **both ways (`A vs. B` and `B vs. A`)**:
     * When a candidate wins **both ways**, we mark them **`Confident`**.
     * When #3 and #4 **flip winners depending on who is read second**, we refuse to guess — we flag #3 as **`Contested`** and show the recruiter **both candidates side-by-side** with the exact trade-off (e.g., German AI lab research vs. published conference paper) so the human makes the final call in 10 seconds.

---

### 1. Attention — Why Single-Pass Ranking Breaks ($N = 30$)

* **Comparative Ranking Scoreboard (`canonical` vs. `inside-out` Permutations)**:

| Ranking Benchmark Metric ($N = 30$) | `raw-single-pass` (30 Raw CVs in 1 Call) | `digest-single-pass` (30 Digests + Axes in 1 Call) | **Mechanism E Tournament (`mech-e-tournament`)** |
|---|:---:|:---:|:---:|
| **Prompt Context per Call** | 30 Raw CVs (~18.7k tokens) | 30 Digests (~5.8k tokens) | **7–8 Digests (~1.0k tokens) in Stage 2; 8 or 2 Full CVs in Stage 3** |
| **Core Top 3 Overlap** | **2 / 3 (66.7%, Jaccard `50.0%`)** (`#3 cand_14 -> #6`, `#28 cand_20 -> #3`) | **3 / 3 (100.0%, Jaccard `100.0%`)** | **3 / 3 (100.0%, Jaccard `100.0%`)** (`cand_25`, `cand_27`, `cand_14`) |
| **Top 5 Contenders Overlap** | **3 / 5 (60.0%, Jaccard `42.9%`)** | **4 / 5 (80.0%, Jaccard `66.7%`)** | **4 / 5 (80.0%, Jaccard `66.7%`)** (`cand_25, 27, 14, 30`) |
| **Top 8 Finalists Overlap** | 6 / 8 (75.0%, Jaccard `60.0%`) | **5 / 8 (62.5%, Jaccard `45.5%`)** *(3 of 4 mid-ranks `#5–#8` vanish)* | **6 / 8 (75.0%, Jaccard `60.0%`)** *(under reshuffled group draws)* |
| **#1 Product Spike (`cand_11`) in Top 8** | **0 / 2 runs (0%)** | **1 / 2 runs (50%)** | **2 / 2 runs (100%)** *(full-CV reload places him at `#8` across 8/8 shifts)* |

* **PPT Takeaway**:
  * **Compression alone (`digest-single-pass`) fixes the Top 3, but fails at Ranks `#5–#8` (`45.5%` Jaccard)**. Small-batch 4-of-8 halving keeps spiky contenders (`cand_11`) alive, while reloading full CVs for the final 8 reveals his UI/UX (`Figma`/`Framer`) specialization and locks him at `#8` with `0.0` variance across all 8 permutations.

---

### 2. Positional Bias Canceled at Every Layer (Stage 2, Stage 3A, Stage 3B)

* **Layer 1 — Stage 2 Within-Group Order Bias (7–8 Digests per Group, Forward vs. Reverse)**:
  * Across **92 candidate evaluations**, **44 / 92 (47.8%)** shifted rank when group order reversed (`mean |fwd - rev| = 0.59`, `max = 3 ranks`).
  * Caught **8 cutoff-boundary flips (`#4` vs. `#5`)**, rescuing candidates like `cand_19_abdullah_khan` (`fwd = #6 -> rev = #3`) and `cand_11_muhammad_ahad_sajjad` (`fwd = #5 -> rev = #4`) from single-order elimination.
* **Layer 2 — Stage 3A Finalist Slot Bias (8 Full CVs, 4x Latin-Square Cyclic Shifts)**:
  * **14 / 16 (87.5%)** finalist evaluations shifted by 1–2 ranks depending on slot position (`cand_25` dropped from `#1` to `#3` in `Perm 3` of both runs).
  * Averaging across 4 cyclic shifts produced a clean **1.75-rank gap** (`4.50` vs. `6.25`) separating the Top 5 from Ranks `#6–#8`.
* **Layer 3 — Stage 3B Bidirectional Pairwise Verification (Top 5, `A vs B` + `B vs A`)**:
  * Across **20 pairs (40 calls)**, **15 / 20 (75.0%)** were order-invariant and **5 / 20 (25.0%)** flipped winners when reversed.
  * **100% (5 / 5)** of flipped pairs awarded the win to whichever candidate sat in the **second slot (`Candidate B`)** — proving that single-direction pairwise comparison systematically awards false victories to recency position.

---

### 3. The Recruiter Payoff — `Confident` vs. `Contested` Top 3

* **Epistemic Honesty at the Top-3 Boundary**:
  * In **`mech-e-tournament-canonical`**: `#1 cand_25_muhammad_abdullah` (**4–0–0, 8 pts**) and `#2 cand_14_jatindar_kumar_mamnani` (**3–0–1, 6 pts**) win in both directions (`Confident #1` and `Confident #2`), while `#3` is marked **`Contested`** between `cand_27_muhammad_taha_mukhtar` (DFKI/DAAD H100 research + GSoC CVAT) and `cand_20_ali_awais_safdar` (FIT 2024 conference paper + medical VQA) after their direct matchup flipped on reversal.
  * In **`mech-e-tournament-inside-out`**: `#1 cand_27` (**7 pts**), `#2 cand_25` (**6 pts**), and `#3 cand_14` (**5 pts**) cleanly clear `#4 cand_18` (**1 pt**) and `#5 cand_30` (**1 pt**) as a **`Confident Top 3`** with a **4-point gap** at the `#3 / #4` boundary.

---

## Architecture (3 Slides)

### Slide 1: From 7 Filtration Aspects to Emergent Excellence
* **7 Baseline Aspects (Deterministic Filtration)**: `identity`, `work_history`, `education`, `skills_demonstrated`, `skills_declared`, `logistics`, `extraction_metadata` — built for $0 knockout matching, not comparative ranking (excellence is an emergent property).
* **2 New Open-World Aspects**:
  * **`role_claims`**: Substantive work bullets extracted as `[claim_id:tier] skills, nouns -> action | outcome`.
  * **`notable_signals`**: High-signal non-work spikes (open-source, publications, competitions, awards).
* **Prompt & Pipeline Optimizations** (from `role_claims` / `notable_signals` extraction prompts + [`candidateExtractionService.ts`](/src/lib/extraction/pipeline/candidateExtractionService.ts)): Proposition admission gate (18 filler claims stripped), intra-role consolidation, strict field orthogonality, cross-aspect deduplication (1 duplicate dropped), and line-marker fidelity (`["L18", "L19"]`) for deterministic $O(1)$ quote hydration.

### Slide 2: Anatomy of the ~143-Token Compressed Digest
* **Format Breakdown (`H / N -> A | O`)**:
  * Candidate header (`H`): verified merged full-time tenure, highest degree + normalized university, city/logistics.
  * Role header (`H`): `entry_id: Title @ Employer (promotion prefix, dates, tenure & type)`.
  * Claim tuple (`N -> A | O`): `[claim_id:tier] deduplicated skills + raw_nouns -> compact_action | quantified outcome`.
  * Spikes block (`spikes:`): `[signal_id:tier] Context Label: raw_nouns -> compact_action | outcome`.
* **Zero-LLM Compilation**: Assembled deterministically in TypeScript ([`serializeCandidateDigest.ts`](/src/lib/extraction/digest/serializeCandidateDigest.ts)) and fed directly into Stage 1 pool overview and emergent axis discovery.

### Slide 3: Ranking Tournament Overview (Backup / High-Level Funnel)
* High-level summary of the 4-stage funnel (**Stage 0** $0 deterministic knockouts $\rightarrow$ **Stage 1** ~3.9k-token emergent axis discovery $\rightarrow$ **Stage 2** 4-of-8 forward/reverse halving $\rightarrow$ **Stage 3** full-CV 4x Latin-Square + bidirectional pairwise $\rightarrow$ **`Confident` or `Contested` Top 3**).
* See the **Tournament / Ranking (3 Slides)** section above for full benchmark metrics and pitch details.
