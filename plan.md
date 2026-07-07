# GrowEasy AI-Powered CSV Importer — Project Plan

## 1. Goal Recap

Build a full-stack app that:
1. Lets a user upload **any** CSV (arbitrary column names/layout).
2. Previews raw rows client-side (no AI yet).
3. On confirmation, sends data to a backend which uses an LLM to intelligently map arbitrary columns → fixed **GrowEasy CRM schema**.
4. Returns structured JSON (imported + skipped records) and displays it in a second table.

Evaluated on: AI prompt engineering / field mapping accuracy, backend API quality, frontend UX, code quality, and overall engineering/production-readiness.

---

## 2. Tech Stack Decisions

| Layer | Choice | Reason |
|---|---|---|
| Frontend | Next.js (App Router) + TypeScript + Tailwind CSS | Required by spec, fast to build responsive UI |
| CSV Parsing (client) | `papaparse` | Robust, handles quoted commas/newlines, streaming support |
| Table UI | `@tanstack/react-table` + `react-virtual` (bonus: virtualization) | Sticky headers, sorting, large-dataset performance |
| Backend | Node.js + Express + TypeScript | Required by spec |
| CSV Parsing (server) | `papaparse` / `csv-parse` (Node) | Same tolerant parsing on server side |
| AI | Anthropic Claude (`claude-sonnet` family) via `@anthropic-ai/sdk`, structured JSON output | Configurable — abstract behind an `AIProvider` interface so OpenAI/Gemini could be swapped in |
| Validation | `zod` | Runtime-validate AI output against CRM schema before returning to client |
| State (optional) | None required — stateless; optionally Redis/SQLite if we want upload history | Spec says DB optional |
| Testing | `vitest` / `jest` + `supertest` | Unit + API tests |
| Deployment | Frontend → Vercel, Backend → Railway/Render | Matches bonus points |
| Containerization | Docker + docker-compose (bonus) | Local parity + easy grading |

---

## 3. High-Level Architecture

```
[Browser]
  ├─ Upload CSV (drag&drop / picker)
  ├─ Parse locally with papaparse → raw rows (NO AI call)
  ├─ Render preview table (sticky header, scrollable)
  ├─ "Confirm Import" → POST /api/import (raw rows + headers)
  │
  ▼
[Express API]
  ├─ Validate payload (size limits, row count, CSV shape)
  ├─ Chunk rows into batches (e.g. 20–30 rows/batch)
  ├─ For each batch → AIProvider.extract(batch, headers)
  │     └─ Sends system prompt + batch to Claude
  │     └─ Requests strict JSON array output
  │     └─ zod-validates response
  │     └─ Retries batch (bonus) on failure/parse error
  ├─ Merges all batches → applies business rules
  │     (skip if no email & no mobile, dedupe extra emails/phones into crm_note, enforce enums)
  ├─ Returns { imported: [...], skipped: [...], totalImported, totalSkipped }
  │
  ▼
[Browser]
  └─ Renders result table + summary counts
```

---

## 4. Backend API Contract (draft)

**POST `/api/import`**
Request:
```json
{
  "headers": ["Full Name", "Email Address", "Phone", "..."],
  "rows": [{ "Full Name": "John Doe", "Email Address": "john@x.com", "...": "..." }]
}
```
Response:
```json
{
  "imported": [ { "created_at": "...", "name": "...", "email": "...", "...": "..." } ],
  "skipped": [ { "originalRow": {...}, "reason": "no email or mobile number found" } ],
  "totalImported": 42,
  "totalSkipped": 3,
  "batches": { "total": 3, "succeeded": 3, "retried": 1 }
}
```

**GET `/api/health`** — basic health check for deployment.

---

## 5. AI Prompt Design (core differentiator)

- **System prompt** encodes: the exact CRM schema + descriptions, the 4 allowed `crm_status` values, the 5 allowed `data_source` values (blank if unsure), date-format requirement (`new Date()`-parseable), rules for multiple emails/phones → `crm_note`, and the skip rule (no email AND no mobile → skip).
- **Per-batch user prompt**: include the original headers once, then the batch rows as JSON (not raw CSV, to avoid delimiter ambiguity), and explicitly instruct: "Return ONLY a JSON array, one object per input row, in the same order, with a `_skip: true/false` and `_skipReason` field so we can reconcile 1:1 even though we drop skipped rows in the final output."
- Force structured output (JSON mode / tool-use with a `submit_crm_batch` tool + JSON schema) rather than freeform text — this makes parsing deterministic and lets zod validation catch model errors.
- Use low temperature (e.g. 0–0.2) for consistency.
- Batch size tuned to stay well within context + keep latency reasonable (start at 25 rows/batch, configurable via env var).

---

## 6. Business Rules Layer (post-AI, deterministic — don't trust the LLM alone)

Even with a good prompt, enforce these in code after getting the AI response:
1. `crm_status` ∈ allowed enum, else blank/null.
2. `data_source` ∈ allowed enum, else blank.
3. `created_at` passed through `new Date()`; if invalid → fallback to upload timestamp or mark skipped-with-warning (decide and document).
4. Row skipped if both `email` and `mobile_without_country_code` are empty — enforced in code, not just trusted from AI.
5. Escape/sanitize any newlines in `crm_note`/`description` so downstream CSV export (if any) stays valid.

---

## 7. Frontend Requirements Mapping

| Spec Requirement | Implementation |
|---|---|
| Drag & drop + file picker | `react-dropzone` or custom `<input type="file">` + drop handlers |
| Preview table, no AI yet | Parse with papaparse client-side, render immediately |
| Sticky headers, h/v scroll, responsive | Tailwind `overflow-auto`, `sticky top-0`, `@tanstack/react-table` |
| Confirm button | Only after this does `fetch('/api/import')` fire |
| Result table: imported/skipped/totals | Second `<ResultTable>` + summary cards |
| Loading states | Skeleton rows + progress indicator during batch AI processing (can use SSE/websocket or simple polling for bonus "progress indicator") |
| Error handling | Toasts for parse errors, network errors, per-batch failures |
| Dark mode (bonus) | Tailwind `dark:` classes + theme toggle |

---

## 8. Folder Structure (proposed)

```
groweasy-csv-importer/
├── apps/
│   ├── web/                      # Next.js frontend
│   │   ├── app/
│   │   │   ├── page.tsx          # Upload → Preview → Confirm → Result flow
│   │   │   └── layout.tsx
│   │   ├── components/
│   │   │   ├── Dropzone.tsx
│   │   │   ├── PreviewTable.tsx
│   │   │   ├── ResultTable.tsx
│   │   │   ├── SummaryCards.tsx
│   │   │   └── ui/...
│   │   ├── lib/
│   │   │   ├── csvParse.ts
│   │   │   └── api.ts
│   │   └── types/crm.ts
│   └── api/                      # Express backend
│       ├── src/
│       │   ├── index.ts
│       │   ├── routes/import.ts
│       │   ├── services/
│       │   │   ├── aiProvider.ts       # interface + ClaudeProvider impl
│       │   │   ├── batching.ts
│       │   │   ├── businessRules.ts
│       │   │   └── csvService.ts
│       │   ├── schemas/crmRecord.schema.ts   # zod schema
│       │   ├── middleware/ (error handler, upload limits)
│       │   └── config/env.ts
│       ├── tests/
│       └── Dockerfile
├── packages/
│   └── shared-types/              # shared CRM types/schema (optional monorepo)
├── docker-compose.yml
├── README.md
└── .env.example
```

---

## 9. Phase-Wise Implementation Plan

### **Phase 0 — Setup & Scaffolding** (0.5 day)
- Init monorepo (or two separate repos/folders) with Next.js frontend + Express/TS backend.
- Configure ESLint, Prettier, TypeScript strict mode.
- Set up `.env.example` (AI API key, batch size, port, CORS origin).
- Set up Docker files (bonus) early so dev environment stays consistent.

### **Phase 1 — Frontend: Upload & Preview (no AI)** (1 day)
- Build Dropzone (drag & drop + file picker) with file-type/size validation.
- Parse CSV client-side with papaparse (handle quoted fields, BOM, delimiter detection).
- Render `PreviewTable`: sticky header, horizontal + vertical scroll, responsive column widths.
- Add basic empty/error states (invalid file, empty CSV, too many rows).
- **No backend call yet** — confirm this constraint is visibly respected.

### **Phase 2 — Backend: Skeleton API + CSV Ingestion** (1 day)
- Express app scaffold, `/api/health`, `/api/import` route stub.
- Accept `{ headers, rows }` JSON payload (frontend already parsed CSV — avoids re-parsing ambiguity, but also add a raw-file-upload variant using `multer` + server-side parse for robustness/fallback).
- Input validation (size limits, malformed payload) + centralized error-handling middleware.
- Implement batching utility (split rows into configurable batch sizes).

### **Phase 3 — AI Extraction Engine** (1.5–2 days, core focus)
- Define CRM `zod` schema (matches the field table) + enum constants (`CRM_STATUS`, `DATA_SOURCE`).
- Build `AIProvider` interface (`extractBatch(headers, rows): Promise<CrmRecord[]>`) so provider is swappable.
- Implement `ClaudeProvider` using tool-use/JSON-schema-constrained output for determinism.
- Write and iterate on the system prompt covering all AI Instructions (status enum, source enum, date format, note-merging rules, multi-email/phone handling, skip rule).
- Implement retry logic per batch (bonus: exponential backoff, cap retries, isolate failures so one bad batch doesn't fail the whole import).
- Post-process: apply deterministic business-rules layer (Section 6) on top of AI output — never trust AI alone for enum/skip correctness.
- Test against all example CSV types mentioned (Facebook Lead Export, Google Ads Export, real-estate CRM export, messy manual sheet) using representative fixture files.

### **Phase 4 — Frontend: Confirm → Result Display** (1 day)
- Wire "Confirm Import" button to call `/api/import` with parsed rows.
- Loading/progress UI while backend processes batches (simple progress bar tied to batch count, or SSE stream for real per-batch updates — bonus).
- `ResultTable` showing imported records (CRM schema columns) + separate `SkippedTable`/section with reasons.
- `SummaryCards`: total imported, total skipped, batch success/retry stats.
- Error handling: partial failures, network errors, empty results.

### **Phase 5 — Polish, Edge Cases & Bonus Features** (1–1.5 days)
- Virtualized tables for large CSVs (`@tanstack/react-virtual`).
- Dark mode toggle.
- Streaming/incremental parsing for very large files.
- Unit tests: CSV parsing, business-rules layer, batching logic, zod schema validation.
- API tests with `supertest` (mock AI provider for deterministic tests).
- Edge cases: empty CSV, single-column CSV, CSV with only headers, huge files, duplicate headers, non-UTF8 encoding, rows with only whitespace, extremely long note fields.
- Accessibility pass (keyboard nav, ARIA on dropzone/table).

### **Phase 6 — Deployment & Submission** (0.5 day)
- Deploy frontend to Vercel, backend to Railway/Render; wire env vars + CORS.
- Final README: setup instructions, env vars, architecture overview, how AI mapping works, how to run locally/with Docker, known limitations.
- Smoke-test the publicly hosted app end-to-end with all sample CSV types.
- Push to public GitHub repo, tag a release if useful.
- Send submission email to `varun@groweasy.ai` with: hosted app link, GitHub repo link, README, position applied for.

---

## 10. Suggested Timeline

| Phase | Duration | Cumulative |
|---|---|---|
| 0. Setup | 0.5 day | 0.5 |
| 1. Frontend upload/preview | 1 day | 1.5 |
| 2. Backend skeleton | 1 day | 2.5 |
| 3. AI extraction engine | 1.5–2 days | 4–4.5 |
| 4. Frontend result display | 1 day | 5–5.5 |
| 5. Polish/bonus/tests | 1–1.5 days | 6–7 |
| 6. Deploy & submit | 0.5 day | 6.5–7.5 |

Total: **~1–1.5 weeks** of focused part-time work, or **~4–5 full days** if working on it full-time.

---

## 11. Risk / Watch-Out List

- **LLM non-determinism**: mitigate with low temperature, strict JSON schema/tool-use, and a deterministic business-rules layer on top.
- **Large CSVs blowing context**: strict batching + row/column truncation guard (e.g., cap description/note field length before sending to AI).
- **Ambiguous column mapping** (e.g., "Phone" vs "Mobile" vs "WhatsApp Number"): give the AI a few explicit examples of tricky mappings in the system prompt (few-shot).
- **Cost/latency**: parallelize batch calls with a concurrency limit (e.g., `p-limit`), not fully sequential.
- **CSV edge cases**: quoted commas, embedded newlines, differing encodings — rely on papaparse rather than hand-rolled parsing.
- **Skip-rule leakage**: don't let AI decide skip on its own — always re-check email/mobile presence in code before finalizing.
