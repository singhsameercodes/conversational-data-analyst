# Conversational Data Analyst

A full-stack conversational analytics application for banking operations. Analysts can ask natural-language questions about branches, customers, onboarding applications, and transactions and receive grounded, read-only answers backed by deterministic SQLite queries, structured tables, and interactive charts.

---

## 1. Project Overview

**Conversational Data Analyst** pairs a React/Vite chat and visualization interface with an Express API powered by a LangGraph `createAgent` workflow and DeepSeek Flash. Instead of letting the LLM generate raw SQL, the agent invokes **8 strongly-typed, read-only Drizzle ORM tools** against a local SQLite database (`@libsql/client`).

Key capabilities:
- Natural-language querying over seeded Indian retail and SME banking datasets.
- Multi-turn conversational context via LangGraph checkpointing (`MemorySaver`).
- Strictly read-only, Zod-validated database tools preventing SQL injection and unintended mutations.
- Interactive Recharts visualizations with PNG export (`html-to-image`) and tabular breakdowns.
- Indian Rupee (`INR` / `₹`) formatting and deterministic seeding for reproducible results.

---

## 2. Architecture

```mermaid
flowchart LR
    UI["React / Vite UI\n(Tailwind + Recharts)"]
    API["Express API\n(Helmet, CORS, Rate Limit)"]
    AGENT["LangGraph createAgent\n+ DeepSeek Flash\n(MemorySaver)"]
    TOOLS["8 Read-Only\nDrizzle ORM Tools\n(Zod-validated)"]
    DB[("SQLite Database\n(@libsql/client)")]

    UI -->|HTTP / JSON| API
    API -->|Prompt + thread_id| AGENT
    AGENT -->|Tool calls| TOOLS
    TOOLS -->|Parameterized SELECTs| DB
    DB -->|Rows| TOOLS
    TOOLS -->|Structured results| AGENT
    AGENT -->|Grounded answer + chart data| API
    API -->|Response| UI
```

**Data flow:**
1. The **React / Vite UI** sends the user's question and conversation `thread_id` to the Express API.
2. The **Express API** applies security headers (`helmet`), CORS, and rate limiting (`express-rate-limit`), then invokes the LangGraph agent with a configurable timeout (`AGENT_TIMEOUT_MS`).
3. **LangGraph `createAgent` + DeepSeek Flash** interprets the question, retains session history via `MemorySaver`, and selects from the **8 Read-Only Drizzle ORM Tools**.
4. Each tool validates its arguments with `zod` and executes parameterized `SELECT` queries via Drizzle ORM against **SQLite (`@libsql/client`)**.
5. The agent synthesizes a grounded natural-language response along with structured data for charts and tables rendered in the UI.

---

## 3. Setup & Run Instructions

### Prerequisites
- Node.js 20+ (with `npm`)
- A DeepSeek API key

### Environment Setup

Copy `server/.env.example` to `server/.env` and set your API key:

**Windows (PowerShell):**
```powershell
Copy-Item server\.env.example server\.env
```

**macOS / Linux:**
```bash
cp server/.env.example server/.env
```

Edit `server/.env` (never commit this file):
```env
PORT=4000
NODE_ENV=development
DATABASE_URL=file:./data/banking.db
DEEPSEEK_API_KEY=<PASTE_YOUR_DEEPSEEK_API_KEY>
DEEPSEEK_BASE_URL=https://api.deepseek.com
DEEPSEEK_MODEL=deepseek-flash
CLIENT_ORIGIN=http://localhost:5173
AGENT_TIMEOUT_MS=30000
```

### Install Dependencies

**Windows (PowerShell):**
```powershell
npm.cmd install
npm.cmd --prefix server install
npm.cmd --prefix client install
```

**macOS / Linux:**
```bash
npm install
npm --prefix server install
npm --prefix client install
```

### Push Schema & Seed Database

**Windows (PowerShell):**
```powershell
npm.cmd --prefix server run db:push
npm.cmd --prefix server run db:seed
```

**macOS / Linux:**
```bash
npm --prefix server run db:push
npm --prefix server run db:seed
```

### Run Development Servers

Starts the Express API on `http://localhost:4000` and the Vite UI on `http://localhost:5173`.

**Windows (PowerShell):**
```powershell
npm.cmd run dev
```

*(Or separately in two terminals: `npm.cmd --prefix server run dev` and `npm.cmd --prefix client run dev`.)*

**macOS / Linux:**
```bash
npm --prefix server run dev
npm --prefix client run dev
```

### Run Tests

**Windows (PowerShell):**
```powershell
npm.cmd test
```

**macOS / Linux:**
```bash
npm --prefix server run test && npm --prefix client run test
```

### Typecheck & Build

**Windows (PowerShell):**
```powershell
npm.cmd run typecheck
npm.cmd run build
```

**macOS / Linux:**
```bash
npm --prefix server run typecheck && npm --prefix client run typecheck
npm --prefix server run build && npm --prefix client run build
```

---

## 4. Sample Banking Datasets

Running `db:seed` populates `server/data/banking.db` deterministically with four core tables:

| Table | Row Count | Highlights |
| --- | --- | --- |
| `branches` | **10** | Regional banking branches across India. |
| `customers` | **60** | Retail and SME customers, including **2 zero-transaction** customers for edge-case/inactive-account analysis. |
| `onboarding_applications` | **260** | Spanning **12 months**: **175 Retail** and **85 SME** applications. |
| `transactions` | **520** | Mix of `Completed`, `Failed`, and `Reversed` transactions, engineered with a distinct **Top 5** customers by volume starting with **Apex Textiles Pvt Ltd = ₹48,20,000**. |

---

## 5. Assumptions

- **Currency:** All monetary amounts are denominated in Indian Rupees (**INR / `₹`**) and formatted using the Indian numbering system where appropriate (e.g. `₹48,20,000`).
- **Default Transaction Status:** Revenue, volume, and top-customer aggregations default to **`Completed`** transactions unless the user explicitly asks to include `Failed` or `Reversed` records.
- **Deterministic Seed:** Data generation uses a seeded **Mulberry32** PRNG so `db:seed` produces identical datasets, totals, and rankings across every environment.
- **Single-User Local SQLite:** The application assumes a single local analyst connecting to a file-backed SQLite database (`file:./data/banking.db`) with no multi-tenant isolation.

---

## 6. Completed Functionality

- [x] Full-stack monorepo (`client` React/Vite + `server` Express/TypeScript)
- [x] Deterministic banking schema and Mulberry32 seed script (`branches`, `customers`, `onboarding_applications`, `transactions`)
- [x] LangGraph `createAgent` integration with DeepSeek Flash (`@langchain/deepseek`)
- [x] 8 read-only, Zod-validated Drizzle ORM tools for safe analytics querying
- [x] Multi-turn conversation state via `MemorySaver`
- [x] Express security hardening (`helmet`, `cors`, `express-rate-limit`, request timeout)
- [x] Interactive chat UI with Recharts visualizations and PNG export (`html-to-image`)
- [x] Unit/integration test setup with Vitest (`server` + `client`)

---

## 7. Known Limitations

- **In-memory checkpointer (`MemorySaver`):** Conversation history is stored in process memory and is lost whenever the server restarts. It also does not share state across multiple server instances.
- **SQLite concurrency:** File-backed SQLite is well-suited for local demos and single-user reads, but is not designed for high-concurrency multi-user production workloads.
- **No authentication or RBAC:** All endpoints are open locally with no user login, tenant scoping, or role-based access control.
- **LLM latency:** Response times depend on external DeepSeek API latency and the number of sequential tool calls the agent makes per question.

---

## 8. How to Productionise

To deploy this application safely in a production banking environment:

1. **PostgreSQL with a Read-Only Role:** Migrate from SQLite to managed PostgreSQL and bind the analytics tools to a dedicated database role granted only `SELECT` permissions on curated views.
2. **Persistent Checkpointing (`PostgresSaver`):** Replace `MemorySaver` with LangGraph's `PostgresSaver` so multi-turn threads survive restarts and work across horizontally scaled API replicas.
3. **Redis Caching:** Cache frequent read-only aggregate queries and repeated prompt/tool results in Redis with short TTLs to cut database load and LLM latency.
4. **JWT / OAuth RBAC:** Add OAuth 2.0 / OIDC authentication with JWT validation and enforce row-level or branch-level RBAC inside the Drizzle tool layer (never relying solely on the system prompt).
5. **OpenTelemetry / Langfuse Tracing:** Instrument Express routes, Drizzle queries, and LangGraph agent steps with OpenTelemetry and Langfuse to monitor latency, token usage, tool call accuracy, and errors.
6. **Docker + CI/CD:** Containerize `server` and `client` with multi-stage Dockerfiles, run `typecheck`, `test`, and `build` in CI, manage secrets via a vault/secret manager, and deploy behind TLS with automated migrations.

---

## 9. AI Tool Disclosure & Personal Decisions

### AI Tool Disclosure
This project was built with assistance from **Antigravity** (AI coding assistant) for scaffolding, code generation, documentation drafting, and iterative refactoring. All generated code, queries, and documentation were reviewed and verified locally. No real API keys or sensitive credentials are stored in this repository.

### Personal Architectural Decisions
- **Read-only tool layer instead of text-to-SQL:** Chose 8 explicit, Zod-validated Drizzle ORM tools rather than letting the LLM write raw SQL. This guarantees read-only access, enforces business defaults (such as `Completed`-only aggregations), and eliminates SQL syntax errors and injection risks.
- **Deterministic Mulberry32 seed data:** Used a seeded PRNG with deliberate edge cases (2 zero-transaction customers, `Failed`/`Reversed` statuses, and a known Top 5 led by `Apex Textiles Pvt Ltd = ₹48,20,000`) so answers can be objectively verified during testing.
- **LangGraph `createAgent` + DeepSeek Flash:** Selected DeepSeek Flash via `@langchain/deepseek` for a fast, cost-effective tool-calling loop orchestrated by LangGraph's built-in state management.
- **Local-first SQLite with `@libsql/client`:** Kept local setup zero-dependency without requiring Docker or a running Postgres instance, while using Drizzle ORM so migrating the schema and tools to PostgreSQL later requires minimal changes.
