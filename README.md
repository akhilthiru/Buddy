# Buddy (Flatmate)

## 1. Overview

Buddy is a person-first flatmate discovery and compatibility platform (initially targeting Thiruvananthapuram, Kerala, with multi-city demo data). It runs as a Node.js + TypeScript modular monolith featuring deterministic 7-vector compatibility scoring, real-time WebSocket chat, PostgreSQL persistence, and an 11-agent software engineering workflow.

---

## 2. Prerequisites

- **Node.js**: `v22.6+` (tested with `v22.17.0`; required for `--experimental-strip-types`)
- **npm**: `10.x` (tested with `10.9.2`)
- **PostgreSQL** *(optional — server falls back to in-memory storage if DB is unavailable)*:
  - **Docker & Docker Compose** (runs `postgres:16-alpine` on port `5433` via `docker-compose.yml`), **or**
  - Local **PostgreSQL 14** (`/usr/lib/postgresql/14/bin/pg_ctl` expected by `npm run db:start`)
- **Agent-enabled IDE or CLI**: Any AI coding IDE/CLI configured to load project instructions, rules, skills, and agent definitions (`AGENTS.md`, `GEMINI.md`, `.agents/agents/`, `.agents/rules/`, `.agents/skills/`, `.agents/workflows/`)
- **API Keys** *(optional in local dev)*:
  - `GEOAPIFY_API_KEY`: location autocomplete & reverse geocoding (falls back to curated Indian localities when unset)
  - `GEMINI_API_KEY`: assistive compatibility explanations ("Why You Click") via Gemini (falls back to deterministic explanations when unset)

> **TODO**: Add `GEMINI_API_KEY` and `GEMINI_MODEL` to `.env.example` so all optional environment variables read by `src/config/env.ts` and `src/modules/ai/gemini.client.ts` are documented in one place.

---

## 3. Local Setup

1. **Clone and switch to `develop`** (active integration branch):
   ```bash
   git clone git@github.com:akhilthiru/Buddy.git
   cd Buddy
   git checkout develop
   ```

2. **Install dependencies**:
   ```bash
   npm install
   ```

3. **Configure environment variables**:
   ```bash
   cp .env.example .env
   ```
   Defaults in `.env.example` use `PORT=3000`, `CORS_ORIGIN=http://localhost:3000`, and `DATABASE_URL=postgresql://postgres:postgres@127.0.0.1:5433/flatmate`.

4. **Start PostgreSQL** *(optional; skip to use in-memory fallback)*:
   ```bash
   # Option A: Docker (recommended; auto-applies ./migrations on first boot)
   docker compose up -d

   # Option B: Local Postgres 14 cluster in .pgdata/
   npm run db:start
   ```

5. **Run migrations & seed demo data** *(when using PostgreSQL)*:
   ```bash
   npm run db:migrate
   npm run db:seed
   ```
   Demo accounts (`+919900000001` – `+919900000020`) all sign in with development OTP `123456`.

6. **Run the application**:
   ```bash
   npm run dev
   ```
   - User App: `http://localhost:3000/`
   - Developer API Test Console: `http://localhost:3000/test-console`
   - Health Check: `http://localhost:3000/healthz`
   - WebSocket Gateway: `ws://localhost:3000/ws`

---

## 4. Agents

All 11 agents are defined in `.agents/agents/<name>.md` (with YAML frontmatter + role instructions) and governed by `AGENTS.md` and `.agents/rules/`.

**How to invoke (any agent-capable IDE or CLI)**:
- **Subagent-capable IDEs/CLIs**: Delegate by name or `@mention` using your tool's subagent mechanism:
  ```text
  Use the 'backend-engineer' agent (.agents/agents/backend-engineer.md) to <task>.
  ```
- **Single-agent or manual role adoption** *(works in any IDE/CLI)*: Point the assistant directly to the agent and rule files:
  ```text
  Read AGENTS.md and .agents/agents/backend-engineer.md, then act as backend-engineer to <task>.
  ```
- **Parallel / multi-agent execution**: If your IDE supports parallel subagents or agent swarms, dispatch multiple agents from `.agents/agents/` concurrently. If your tool does not auto-discover `.agents/agents/`, import or register those `.md` files in your IDE's custom-agent configuration.

### Configured Agents

| Agent | Purpose | Config |
| :--- | :--- | :--- |
| `chief-orchestrator` | Lifecycle coordination (Workflows A–G), task decomposition, handoff validation, Level 3 escalations. | `.agents/agents/chief-orchestrator.md` |
| `product-strategist` | Market research, competitor analysis, personas, value proposition, MVP scoping. | `.agents/agents/product-strategist.md` |
| `requirements-analyst` | PRD authoring, functional/non-functional specs, Gherkin user stories, traceability. | `.agents/agents/requirements-analyst.md` |
| `ux-designer` | User journeys (4 modalities), IA, mobile-first wireframes, design tokens, WCAG 2.1 AA. | `.agents/agents/ux-designer.md` |
| `solution-architect` | Modular monolith architecture, ADRs, PostgreSQL schema, OpenAPI 3.1 contracts, Level 2 sign-off. | `.agents/agents/solution-architect.md` |
| `frontend-engineer` | UI components, responsive views, client state, API integration, frontend unit tests. | `.agents/agents/frontend-engineer.md` |
| `backend-engineer` | Node.js/TypeScript domain modules, migrations, REST APIs, scoring engine, WebSockets. | `.agents/agents/backend-engineer.md` |
| `ai-engineer` | Gemini compatibility explanations, JSON schema validation, PII sanitization, eval benchmarks. | `.agents/agents/ai-engineer.md` |
| `qa-engineer` | Test strategy, API contract/E2E/unit tests, defect logging, Go/No-Go quality gating. | `.agents/agents/qa-engineer.md` |
| `security-reviewer` | STRIDE threat modeling, OWASP audits, DPDP Act compliance, dependency scans, release sign-off. | `.agents/agents/security-reviewer.md` |
| `devops-engineer` | Dockerfiles, `docker-compose.yml`, CI/CD pipelines, env hygiene, staging & rollback runbooks. | `.agents/agents/devops-engineer.md` |

### Example Prompts per Agent

- **`chief-orchestrator`**
  ```text
  Use 'chief-orchestrator' (.agents/agents/chief-orchestrator.md) to break down the saved-searches feature across backend, frontend, and QA, and check docs/PROJECT_STATUS.md.
  ```
- **`product-strategist`**
  ```text
  Use 'product-strategist' (.agents/agents/product-strategist.md) to review docs/product/mvp-scope.md and validate roommate verification pain points for Kochi students.
  ```
- **`requirements-analyst`**
  ```text
  Use 'requirements-analyst' (.agents/agents/requirements-analyst.md) to add Gherkin acceptance criteria in docs/requirements/backlog.md for reporting suspicious room listings.
  ```
- **`ux-designer`**
  ```text
  Use 'ux-designer' (.agents/agents/ux-designer.md) to specify mobile-first (360px–1440px) wireframe states and ARIA requirements for the room photo gallery in docs/ux/wireframes-and-specs.md.
  ```
- **`solution-architect`**
  ```text
  Use 'solution-architect' (.agents/agents/solution-architect.md) to review our proposed migration in migrations/ and update docs/architecture/api-spec.yaml for the new endpoint.
  ```
- **`frontend-engineer`**
  ```text
  Use 'frontend-engineer' (.agents/agents/frontend-engineer.md) to fix the focus scroll target in src/app/client-app.html.ts and run npm run test:frontend.
  ```
- **`backend-engineer`**
  ```text
  Use 'backend-engineer' (.agents/agents/backend-engineer.md) to add pagination to GET /api/v1/matches in src/app.ts matching docs/architecture/api-spec.yaml and add tests in tests/api.test.ts.
  ```
- **`ai-engineer`**
  ```text
  Use 'ai-engineer' (.agents/agents/ai-engineer.md) to verify PII scrubbing in src/modules/ai/sanitizer.ts for college names and run npm run test:ai.
  ```
- **`qa-engineer`**
  ```text
  Use 'qa-engineer' (.agents/agents/qa-engineer.md) to verify acceptance criteria for mutual unmatching, run npm test, and update docs/testing/defect-log.md.
  ```
- **`security-reviewer`**
  ```text
  Use 'security-reviewer' (.agents/agents/security-reviewer.md) to audit photo upload endpoints in src/app.ts for BOLA and run npm run test:security.
  ```
- **`devops-engineer`**
  ```text
  Use 'devops-engineer' (.agents/agents/devops-engineer.md) to create .github/workflows/ci.yml running npm test and dependency audits on pull requests to develop.
  ```

---

## 5. Multi-Agent Workflow

Work follows **7 sequential workflows (A–G)** defined in `.agents/workflows/` (mirrored in `docs/workflows/` and `.agents/skills/workflow-*/SKILL.md`):

1. **Workflow A — Ideation** (`.agents/workflows/workflow-a-ideation.md` | `/workflow-ideation`):
   `product-strategist` → `chief-orchestrator` → **Human Approval**
2. **Workflow B — Requirements** (`.agents/workflows/workflow-b-requirements.md` | `/workflow-requirements`):
   `requirements-analyst` → `product-strategist` & `ux-designer` (review) → `chief-orchestrator` → **Human Approval**
3. **Workflow C — Architecture & Design** (`.agents/workflows/workflow-c-architecture-and-design.md` | `/workflow-architecture-and-design`):
   `solution-architect` + `ux-designer` (parallel) → `security-reviewer` → `chief-orchestrator` → **Human Approval**
4. **Workflow D — Development** (`.agents/workflows/workflow-d-development.md` | `/workflow-development`):
   `chief-orchestrator` → `backend-engineer` + `frontend-engineer` + `ai-engineer` → `solution-architect` review
5. **Workflow E — Testing** (`.agents/workflows/workflow-e-testing.md` | `/workflow-testing`):
   `qa-engineer` + `security-reviewer` → `solution-architect` Go/No-Go (loops back to Workflow D on Blocker/Critical defects)
6. **Workflow F — Infra & Deployment** (`.agents/workflows/workflow-f-infrastructure-and-deployment.md` | `/workflow-infrastructure-and-deployment`):
   `devops-engineer` → `qa-engineer` + `security-reviewer` (staging smoke & audit) → `chief-orchestrator`
7. **Workflow G — Release** (`.agents/workflows/workflow-g-release.md` | `/workflow-release`):
   `chief-orchestrator` compiles sign-offs → **Mandatory Level 3 Human Approval** → `devops-engineer` deploys

### Governance & Handoffs
- **Source of Truth**: `docs/requirements/PRD.md`, `docs/architecture/api-spec.yaml`, and `docs/architecture/adr/` (see `.agents/rules/01-governance-and-source-of-truth.md`).
- **Authority Levels** (`.agents/rules/02-authority-levels-and-approvals.md`):
  - **Level 1**: Independent execution within approved scope and contracts.
  - **Level 2**: Peer sign-off required (migrations, API contracts, ADRs, auth, CI/CD).
  - **Level 3**: Human approval mandatory (production deploys, destructive migrations, prod secrets, external spending, unmasked PII).
- **Handoff Format**: Every agent emits a **Standard Agent Handoff Report** (`docs/templates/handoff-report-template.md`) naming exact file deliverables, decisions, blockers, and the next recipient.
- **Git Rule** (`.agents/rules/06-git-workflow.md`): Never edit code directly on `main` or `develop`; create a `feature/...` or `fix/...` branch from `develop` and confirm before committing.

### End-to-End Example Prompt

```text
Act as chief-orchestrator and run an end-to-end cycle for adding "Quiet Hours" to user preferences:
1. Have requirements-analyst add Gherkin acceptance criteria to docs/requirements/backlog.md.
2. Have solution-architect update docs/architecture/api-spec.yaml and review the PostgreSQL migration design.
3. Have backend-engineer and frontend-engineer implement the API, migration, and UI in parallel.
4. Have qa-engineer and security-reviewer run npm test and npm run test:security and issue a Go/No-Go report.
Require Standard Agent Handoff Reports at each transition and pause for Level 2/3 approvals where required.
```

---

## 6. Developer Environment

### Recommended Agent IDE Setup
- Open the repository root so your IDE/CLI discovers `AGENTS.md`, `.agents/rules/*.md`, `.agents/agents/*.md`, and `.agents/skills/*/SKILL.md` (plus `GEMINI.md` for Gemini-based tools).
- If your IDE uses tool-specific instruction or agent directories (e.g., `CLAUDE.md`, `.cursor/rules/`, `.github/copilot-instructions.md`), configure it to read `AGENTS.md` and `.agents/` rather than duplicating rules. *(TODO: Add IDE-specific adapter docs if the team standardizes on additional agent IDEs.)*
- Keep `docs/PROJECT_STATUS.md` and `docs/architecture/api-spec.yaml` open as reference when implementing features.

### Folder Structure
```text
.
├── .agents/          # 11 agent definitions, 7 rules, 24 skills, 7 workflow runbooks
├── docs/             # PRD, OpenAPI spec (api-spec.yaml), ADRs, UX specs, test reports
├── migrations/       # Versioned PostgreSQL .up.sql / .down.sql scripts (001–004)
├── src/
│   ├── app.ts        # HTTP router, auth middleware, RFC 7807 error handling, API routes
│   ├── server.ts     # HTTP + WebSocket server entrypoint & DB hydration
│   ├── config/       # Typed env configuration (env.ts)
│   ├── database/     # In-memory store, PostgresStore sync, migrator, seeders
│   ├── modules/      # Domain modules (auth, users, matching, discovery, messaging, listings, locations, preferences, safety, storage, ai)
│   ├── app/          # Server-rendered app shell (client-app.html.ts, test-console.html.ts) & TSX views
│   ├── components/   # UI & feature TSX components
│   └── lib/          # Shared helpers, API client, profile progress checks
├── tests/            # node:test suites (unit, API, security, E2E, AI evals)
├── scripts/          # CLI walkthrough script (manual-walkthrough.ts)
├── public/           # PWA manifest, service worker, icons, logos
└── landing-site/     # Standalone static marketing site (no build step)
```

### Run, Test, and Debug
- **Run dev server** (auto-reloads on file changes; starts `.pgdata` if present):
  ```bash
  npm run dev
  ```
- **Run tests** (powered by Node's built-in test runner):
  ```bash
  npm test                 # All tests (tests/*.test.ts + tests/ai/*.test.ts)
  npm run test:backend     # scoring + auth + api
  npm run test:frontend    # frontend-unit + component-state
  npm run test:security    # OWASP, DPDP, auth, rate-limit, BOLA checks
  npm run test:e2e         # End-to-end user journeys
  npm run test:ai          # AI schema, PII sanitizer, eval benchmark
  npm run test:manual      # Interactive CLI API walkthrough
  ```
- **Debug**:
  - Attach Node inspector:
    ```bash
    node --inspect --experimental-strip-types src/server.ts
    ```
  - Inspect live DB state and endpoints via `/healthz` or `/test-console`.
  - Use dev OTP `123456` with seeded phone numbers (e.g. `+919900000001`).

> **TODOs in current codebase**:
> - `npm run build` (`tsc -p tsconfig.backend.json`) and `npm start` currently fail because imports use `.ts` extensions (`TS5097`) and `src/app/` / `src/components/` reference `next`/`react` packages not listed in `package.json`. Run via `npm run dev` until `tsconfig` and build scripts are reconciled.
> - `.github/workflows/ci.yml` is referenced in `devops-engineer` docs but not yet created.
> - See `TODO.md` for production readiness items (moving `LocalPhotoStorageService` from `uploads/` to cloud object storage).

---

## 7. Onboarding Checklist

- [ ] Install Node.js `v22.6+` (`node -v`) and npm `10.x`.
- [ ] Clone repo, switch to `develop`, and run `npm install`.
- [ ] Copy `.env.example` to `.env` (`PORT=3000`).
- [ ] Start PostgreSQL (`docker compose up -d`) and run `npm run db:migrate && npm run db:seed` *(or verify in-memory fallback)*.
- [ ] Start `npm run dev` and open `http://localhost:3000/` and `http://localhost:3000/test-console`.
- [ ] Run `npm run test:backend` and `npm test` to confirm local test execution.
- [ ] Read `AGENTS.md`, `.agents/rules/06-git-workflow.md`, and `docs/architecture/api-spec.yaml`.
- [ ] Create a feature/fix branch from `develop` before making your first edit.

---

## 8. Troubleshooting

- **`unknown option --experimental-strip-types`**
  - **Cause**: Node.js version is older than `22.6.0`.
  - **Fix**: Upgrade to Node.js `22.6+` (e.g., `22.17.0` via `nvm` or your package manager).

- **Server starts in `In-Memory Fallback` instead of `PostgreSQL`**
  - **Cause**: No PostgreSQL instance is listening on `DATABASE_URL` (`127.0.0.1:5433` in `.env.example`). Note `src/config/env.ts` falls back to port `5432` if `DATABASE_URL` is unset, while `docker-compose.yml` exposes `5433`.
  - **Fix**: Run `docker compose up -d` and verify `.env` has `DATABASE_URL=postgresql://postgres:postgres@127.0.0.1:5433/flatmate`, then restart `npm run dev`.

- **`npm run db:start` fails (`/usr/lib/postgresql/14/bin/pg_ctl` not found)**
  - **Cause**: `db:start` hardcodes a local PostgreSQL 14 binary and `.pgdata/` directory.
  - **Fix**: Use `docker compose up -d` instead (uses `postgres:16-alpine`).

- **Port `3000` vs `4000` mismatch in older docs**
  - **Cause**: Older docs (e.g., `docs/testing/manual-testing-guide.md`) reference port `4000`, while `.env.example` and `src/config/env.ts` default to `3000`.
  - **Fix**: Check `PORT` in `.env` (default `3000`) and open `http://localhost:<PORT>/`.

- **`npm run build` fails with `TS5097` or missing `next`/`react` modules**
  - **Cause**: `tsconfig.backend.json` compiles `src/**/*` including Next/React `.tsx` files and `.ts` import suffixes without `allowImportingTsExtensions`.
  - **Fix**: Use `npm run dev` (runs directly via Node 22 `--experimental-strip-types`) for local development and testing.

- **1 failure in `npm test` (`tests/express-interest.test.ts:511`)**
  - **Cause**: Existing assertion mismatch on `develop` (`profileAvatarTrigger` vs `profBasicsPhotoUrl`).
  - **Fix**: Run scoped suites (`npm run test:backend`, `npm run test:security`, `npm run test:ai`) while that test is being resolved.
