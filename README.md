![Candidate Screener Hero](docs/hero.jpg)

# Candidate Screener (CVs) — Next.js + AWS Amplify Gen3 + S3 + NVIDIA NIM / Amazon Nova

Multi-user recruitment workspace for uploading PDF resumes, extracting structured candidate profiles with AI, managing job openings, and ranking applicants fairly with human-in-the-loop oversight.

> **Responsible AI**: Automated scoring (0–100) evaluates only experience, skills, and education. Prompts are instructed to ignore age, gender, and physical appearance. Scores are a sorting aid—final shortlisting and hiring decisions always stay with a human recruiter.

## What the App Can Do

### Resume Ingestion & PDF Processing
- **Client-Side PDF Extraction & Security Audit (`pdfjs-dist` + `tesseract.js`)**: Extracts selectable text (up to 20 pages), runs client-side OCR fallback (up to 5 pages) for scanned PDFs, flags hidden tiny/0pt fonts, off-page text, and prompt-injection patterns (`pdfSecurity.ts`), and renders first-page JPEG thumbnails.
- **Duplicate Detection**: Computes SHA-256 file hashes (`/api/documents/check-duplicate`, `/api/documents/replace-version`) to skip duplicates or replace existing versions.
- **Private S3 Storage & Lifecycle**: Resumes (`pdfs` bucket) and candidate attachments (`candidate-media` bucket) are uploaded via presigned URLs (`/api/storage/presign-upload`), accessed via short-lived signed URLs (`/api/storage/signed-url`), and removed via `/api/documents/delete` and `/api/storage/delete`. Failed or duplicate uploads are surfaced in `UploadIssuesPanel`.

### AI-Powered Screening & Search
- **Structured CV Classification (`/api/functions/classify-document`)**: Extracts candidate name, contact details, years of experience, education level, skills, and summary independent of any job opening.
- **Job-Specific Candidate Scoring (`/api/functions/score-candidate`)**: Scores candidates 0–100 against a job opening's requirements, returning written justification, strengths, and alerts. Supports scoring un-scored candidates or force re-scoring all.
- **Semantic Search & Talent Rediscovery**: Natural-language search across the candidate pool (`/api/functions/semantic-search`) and AI-assisted matching of existing candidates to new job openings (`RediscoverModal`, `/api/functions/rediscover-candidates`).
- **Interview Guide & Scorecards (`/api/functions/generate-questions`)**: Generates tailored interview questions (`InterviewGuidePanel`) and structured evaluation scorecards (`ScorecardPanel`).
- **Configurable AI Providers & EU Mode**: Supports **NVIDIA NIM** (default: `nvidia/nemotron-3.5-bolt-e4b`, plus `meta/llama-3.3-70b-instruct`, `deepseek-ai/deepseek-r1`, `qwen/qwen2.5-72b-instruct`, `mistralai/mistral-large-2-instruct`), **Amazon Nova** (`nova-2-lite-v1`, `nova-2-pro-v1`, `nova-micro-v1`, `nova-lite-v1`, `nova-pro-v1`), and **Mistral AI (EU)** (`mistral-small-latest`, `mistral-medium-latest`, `mistral-large-latest`, `open-mistral-nemo`) with opt-in **EU AI Restriction Mode**, configurable per user in Settings (`/api/settings`).

### Workspace Views & Pipeline Management
- **Four Views**:
  - **Cards**: Visual candidate cards with CV thumbnail, score ring, extracted skills, and shortlist toggle (☆/★).
  - **Table**: Dense, sortable comparison table.
  - **Kanban Board**: Drag-and-drop pipeline stages (`@dnd-kit`) with stage-transition event logging.
  - **Analytics**: Funnel KPIs (total candidates, shortlisted, hired, rejected, average AI score) and stage distribution.
- **Blind Screening Mode**: Anonymizes candidate names and identifying details to reduce unconscious bias.
- **Filtering, Sorting & Comparison**: Filter by score, skills, stage, or shortlist status; sort by date, AI score, name, experience, education, stage, last modified, or notes count; compare candidates side by side (`CompareModal`).
- **Batch Actions & CSV Export**: Select multiple candidates for batch scoring/actions and export candidate lists to CSV (with formula-injection neutralization and Blind Screening redaction).
- **Candidate Detail, Outreach & Real-Time Sync**: Built-in PDF viewer, media gallery, notes, email templates (`SendEmailModal`: interview, phone screen, offer, rejection, follow-up, custom) with automatic note logging, and live workspace updates (`useRealtimeSync`).

### Public Application Portal & Team Collaboration
- **Public Job Apply Pages (`/apply`, `/apply/[slug]`)**: Publish job openings with a custom slug, screening questions, optional AI-generated contextual follow-up questions (`/api/public/apply/[slug]/contextual-questions`), GDPR consent, and navigation back to the landing page.
- **Profile & Admin Sections**:
  - **Profile (`ProfileModal` / `/api/profile`)**: Available to both recruiters and admins to view role/account metadata and update their display name.
  - **Admin Panel (`UserManagementModal`)**: Visible only to `admin` users (hidden from recruiters) for user creation/role management (`/api/functions/admin-*`) and manual 6-month GDPR retention purge (`/api/cron/purge-expired`).
- **Strict Access Control**: API routes and PostgreSQL RLS enforce `owner || admin` access on candidate documents, signed S3 URLs, CV version replacement, duplicate checks, and interview guides.
- **Multilingual UI**: Supports English (`en`), Italian (`it`), Spanish (`es`), French (`fr`), and German (`de`).
- **Interactive Landing Page**: Includes a live, interactive demo of the screening workflow (role switcher, blind mode, score threshold, cards/table toggle).

## Architecture

```text
Next.js 15 (App Router + React 18)
  ├── Client (`pdfjs-dist`) ──▶ Text extraction (max 20 pages) + JPEG thumbnail + SHA-256 hash
  ├── AWS Amplify Gen3      ──▶ Auth, Postgres/PostgREST (`documents`, `job_profiles`, `candidate_scores`, etc.)
  ├── AWS S3                ──▶ Private `pdfs` & `candidate-media` buckets via presigned URLs
  └── Next.js API Routes    ──▶ `classify-document`, `score-candidate`, `semantic-search`,
                                `generate-questions`, `rediscover-candidates`, `admin-*`,
                                `profile`, `settings`, `public/apply`, `documents/*`, `storage/*`, `cron/*`
                                  └──▶ NVIDIA NIM / Amazon Nova / Mistral AI (EU)
```

## Setup

### 1. Environment Variables

Configure `.env` (see `.env.example`, `src/lib/s3.ts`, `src/lib/server-auth.ts`, and `src/lib/ai-provider.ts`):

- `AMPLIFY_BACKEND_URL` & `AMPLIFY_BACKEND_PUBLISHABLE_KEY` — Amplify Gen3 backend endpoint and key
- `BUCKET_NAME` & `BUCKET_REGION` — S3 bucket for PDF resumes (default region fallback: `eu-north-1`)
- `MEDIA_BUCKET_NAME` & `MEDIA_BUCKET_REGION` — S3 bucket for candidate media
- `NVIDIA_API_KEY` (and optional `NVIDIA_MODEL`) — NVIDIA NIM API key (`nvapi-...`)
- `NOVA_API_KEY` (and optional `AMAZON_MODEL`) — Amazon Nova API key (optional fallback/provider)
- `MISTRAL_API_KEY` — Mistral AI (EU) API key (optional)
- `CRON_SECRET` — Bearer secret for `/api/cron/purge-expired`

### 2. Database Migrations

Apply the SQL migrations in `migrations/`:
- `migrations/20261210211813_initial_screener_schema.sql`
- `migrations/20261211011800_features_pack.sql`
- `migrations/20261211020000_mistral_and_eu_ai_mode.sql`
- `migrations/20261211021000_ai_provider_columns.sql`
- `migrations/20261211120000_ats_enhancements.sql`
- `migrations/20261211130000_security_and_constraints_hardening.sql`
- `migrations/20261211140000_grant_private_schema_usage.sql`

### 3. Install & Run

```bash
npm install
npm run dev
```

Run checks and tests:

```bash
npm run typecheck
npm test
npm run build
```

Open `http://localhost:3000` to view the landing page and sign in to the workspace.

## Customization

- **AI Models & Endpoints**: `src/lib/ai-models.ts` and `src/lib/ai-provider.ts`
- **CV Extraction Schema**: `src/app/api/functions/classify-document/route.ts`
- **Scoring Prompt**: `src/app/api/functions/score-candidate/route.ts`
- **PDF Page Limit**: `MAX_PAGINAS` (default `20`) in `src/lib/pdfText.ts`
- **Legal & Compliance Notice**: `src/components/LegalModal.tsx`

## European Distribution & Regulatory Compliance (EU / EEA)

This application includes technical and UI controls aligned with EU digital regulations:
- **EU AI Act (Regulation (EU) 2024/1689)** — High-Risk AI System in Employment & Recruitment (Annex III, Point 4(a))
- **GDPR (Regulation (EU) 2016/679)** — General Data Protection Regulation
- **Digital Services Act (Regulation (EU) 2022/2065)** & **ePrivacy Directive (2002/58/EC)**

### 1. EU AI Act Controls
- **Mandatory Human Oversight (Article 14)**: No automated rejections; scores are advisory and paired with human review workflows.
- **Audit Logging (Article 12)**: Classification and scoring runs are logged in `public.ai_model_logs` with timestamps, model names, and parameters.
- **Transparency (Article 13)**: Built-in AI Transparency & Deployer Guide in `src/components/LegalModal.tsx`.

### 2. GDPR Controls
- **Data Minimization (Art. 5(1)(c))**: Passport and age extraction is disabled by default unless the recruiter enables "Travel & Regulatory Verification".
- **EU Cloud Hosting (Chapter V)**: Configure AWS/Amplify and S3 buckets in an EU region (e.g., `eu-north-1`, `eu-central-1`, `eu-west-1`).
- **DSAR Export (`/api/documents/export-dsar`)**: Exports candidate profile, scores, notes, and metadata for GDPR Data Subject Access Requests.
- **6-Month Data Retention Purge (`purge_old_candidates()`)**: Schedule `SELECT public.purge_old_candidates();` monthly (e.g., `0 2 1 * *` via `pg_cron` or an external scheduler) to enforce GDPR Article 5(1)(e) storage limitation.
