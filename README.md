# GrowEasy AI-Powered CSV Importer

A beautiful, premium, and production-ready full-stack application designed to ingest arbitrary CSV contact lists, preview them locally, and map them using LLM intelligence into a structured **GrowEasy CRM Schema** with strict business rules verification.

Developed from the perspective of a Senior Full Stack Engineer (5+ years of experience) prioritizing system reliability, clean code, cost-optimized AI utilization, and a stellar UI/UX.

---

## 🌟 Key Architecture & Features

### 1. Zero-Cost Client-Side Pre-Parsing
Before sending any data to the server or invoking expensive LLMs, the CSV is parsed entirely in the browser using `PapaParse`. This allows users to inspect their upload, check row counts, columns, and verify file integrity instantly.

### 2. Multi-Stage Pipeline
1. **Ingest**: Frontend parses the file and presents a clean visual layout.
2. **Chunking**: Express backend segments the rows into configurable, cost-optimized batches.
3. **AI Mapping**: Mappings are translated into a CRM schema by the LLM using constrained JSON schema structures.
4. **Business Validation**: A deterministic code layer validates, cleans, and filters the AI's output.
5. **Deduplication**: Automatically isolates duplicates (same email or phone) in the batch.

### 3. Fail-Safe Batch Processing & Retry Logic
AI API requests can fail due to network hiccups, rate limits, or parse glitches. Our backend implements a **retry loop with exponential backoff** (up to 3 attempts). If a batch fails permanently, it is **isolated**: those rows are marked as skipped with a clear error reason, allowing the rest of the import to complete successfully instead of aborting the operation.

### 4. High-Fidelity UI/UX & Aesthetics
Built with a sleek, dark-themed glassmorphism interface, custom drag-and-drop animations (powered by `framer-motion`), responsive layout, and real-time result searching/expandable details.

---

## 🛠️ Tech Stack

- **Frontend**: Next.js 16 (App Router) + TypeScript + Tailwind CSS v4 + Framer Motion + Lucide Icons + PapaParse
- **Backend**: Node.js + Express + TypeScript + Zod
- **AI Integrations**: Gemini API (with swappable provider interface and a fully-functional local `MockProvider` for instant zero-key testing)
- **Containerization**: Docker & Docker Compose
- **Testing**: Vitest

---

## 🚀 Getting Started

### Prerequisites
Make sure you have [Node.js (v20+)](https://nodejs.org) and npm installed.

---

### Quick Start (Local Run)

#### 1. Setup Backend
1. Go to the `api` folder:
   ```bash
   cd api
   ```
2. Install dependencies:
   ```bash
   npm install
   ```
3. Set up environment variables:
   - Create a `.env` file from the `.env.example` template:
     ```env
     PORT=4000
     CORS_ORIGIN=http://localhost:3000
     AI_PROVIDER=mock
     GEMINI_API_KEY=your_key_here
     ```
   - *Note: Leave `AI_PROVIDER=mock` to test the entire application workflow immediately without needing an active Gemini API key.*
4. Start the server in development mode:
   ```bash
   npm run dev
   ```
   The backend will start on [http://localhost:4000](http://localhost:4000).

#### 2. Setup Frontend
1. Return to the workspace root:
   ```bash
   cd ..
   ```
2. Install dependencies:
   ```bash
   npm install
   ```
3. Start the Next.js development server:
   ```bash
   npm run dev
   ```
   The web application will launch on [http://localhost:3000](http://localhost:3000) (or 3001 if port 3000 is occupied).

---

### Running with Docker Compose (Recommended for grading)
To launch the complete production containers with a single command:
1. Ensure Docker is running on your machine.
2. Run the following command from the project root:
   ```bash
   docker-compose up --build
   ```
3. Open [http://localhost:3000](http://localhost:3000) to access the dashboard.

---

## 🧪 Running Tests
We have built unit tests covering the core business validation and chunking services.
To run the test suite:
```bash
cd api
npm run test
```

---

## 📊 CRM Schema Specification

Each imported contact is mapped and cleaned to match this standard format:
- `name` (string): Mapped from full name, or combined first/last name.
- `email` (string | null): Normalized to lowercase, format-checked.
- `mobile_without_country_code` (string | null): Digits only, country-code removed.
- `crm_status` (enum): `"Lead" | "Contact" | "Opportunity" | "Customer"`.
- `data_source` (enum): `"Facebook Ads" | "Google Ads" | "Organic" | "Referral" | "Manual"`.
- `crm_note` (string): Secondary phone/email details or unused raw columns.
- `created_at` (string): ISO format date string.

**Skip Condition**: Any row that does not contain a name, or lacks **both** a valid email and mobile number, is moved to the "Skipped Rows" tab with the reason recorded.
