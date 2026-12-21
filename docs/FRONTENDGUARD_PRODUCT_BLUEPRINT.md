# FrontendGuard — Product Blueprint & Single Source of Truth

> **Document purpose:** Preserve the product vision, architecture decisions, technology choices, implementation history, current state, and future roadmap in one maintained reference.
>
> **Status:** Living document<br>
> **Last updated:** 20 December 2026<br>
> **Current implementation stage:** Phase 3 — Analysis Intelligence<br>
> **Current working branch (verified for this reconciliation):** `feature/analysis-engine_v1.0.0`

### Progress checkbox convention

Use Markdown task checkboxes for milestone and implementation status:

- `[ ]` means not started or not yet verified.
- `[ ] **In progress**` means work has started but has not passed verification.
- `[x]` means successfully implemented and verified against its acceptance criteria.
- `[ ] **Deferred**` means intentionally postponed; include the reason where known.

Writing code or discussing a task is not sufficient to mark it complete. Record changed files, tests/builds executed, and limitations before checking an item off. Keep future plans separate from implemented functionality.

## Project Progress

| Phase | Description | Status |
|---|---|---|
| Phase 1 | Foundation and dashboard | [x] |
| Phase 2 | End-to-end scanning | [x] |
| Phase 3.1 | React-aware foundation | [x] |
| Phase 3.2 | React functional correctness | [x] |
| Phase 3.2.1 | React analysis correctness hardening | [x] |
| no-empty-catch follow-up | Phase 3 rule correctness and test follow-up | [x] Delivered after 3.2.1 |
| Phase 3.3 | React accessibility and security | [ ] |
| Phase 3.4 | Advanced analysis and reliability | [ ] |
| Phase 3B | AI-assisted analysis | [ ] Planned; design can proceed alongside deterministic work |
| Phase 3 release milestone | Production configuration and public v1.0 readiness | [ ] |
| Phase 4 | Product evolution | [ ] |
| Post Phase 4 | Playwright and real-browser testing | [ ] |

---

## 1. Product overview

### 1.1 What we are building

**FrontendGuard** is a developer-focused tool that analyzes frontend source code and identifies common problems before they reach production.

The initial focus is on common bugs, code-quality problems, security risks, accessibility issues, and eventually performance problems in modern frontend applications. A key use case is reviewing frontend code produced with AI coding assistants or through “vibe coding”, where code can look correct while still containing subtle defects or unsafe patterns.

FrontendGuard is being developed as a **hybrid frontend quality and safety platform**. Deterministic analysis provides the reproducible foundation; a separate, optional AI assistance layer is planned for contextual explanations and remediation guidance. AI complements deterministic analysis and does not replace or silently alter its findings.

### 1.2 Product objective

The product has two connected objectives:

1. **Detection:** Find likely issues in submitted frontend source code and explain where they occur.
2. **Prevention and improvement:** Help developers understand, prioritize, and fix issues before they become defects.

Immediate AI work begins with an audit of the existing Java-to-Node scan workflow and response contracts against explicit stability criteria. If the audit passes, proceed directly to designing the Java-owned AI integration boundary while deterministic analysis continues. If it fails, address only the blocking contract issues before proceeding. This is a stability gate, not an indefinite deferral. AI remains unimplemented until actual code is delivered and verified.

### 1.3 Intended users

- Frontend developers.
- Full-stack developers working on React applications.
- Developers reviewing AI-generated frontend code.
- Small engineering teams that want a lightweight code-quality safety net.

### 1.4 Product principles

- Findings should be explainable and actionable.
- Prefer high-confidence rules over a large number of noisy rules.
- Never execute submitted source code as part of static analysis.
- Deterministic results remain available and useful if an AI provider is unavailable.
- AI output is optional, schema-validated, clearly labelled, and never presented as a deterministic finding.
- Developers review and approve remediation guidance; the product does not modify source automatically.
- Source-code privacy, explicit consent, and safe logging are required considerations for any AI capability.
- Keep the first version simple and locally runnable.
- Add architectural complexity only when a concrete requirement justifies it.
- Preserve clear boundaries between the frontend, Java API, and analysis engine.
- Treat partial analysis honestly: never present truncated analysis as complete.
- Build in small, testable increments and document what is implemented versus planned.

---

## 2. Final product requirements

The **Project Progress** table at the beginning is the milestone status summary; the phase sections below preserve implementation scope and history. These are product goals, not claims about the current implementation.

- [ ] Analyze supported frontend projects without executing submitted source code.
- [ ] Provide explainable findings with validated file locations, severity, and actionable guidance.
- [ ] Clearly distinguish complete analysis from partial or truncated analysis.
- [ ] Advertise only analysis categories backed by implemented and tested rules.
- [ ] Support useful project workflows, scan history, and reporting as requirements are finalized.
- [ ] Keep deterministic findings distinct from heuristic or AI-generated guidance.
- [ ] Verify security, privacy, accessibility, and operational requirements before launch.

---

## 3. Technology stack

### 3.1 Current stack

| Area | Technology | Responsibility |
|---|---|---|
| Frontend | React | User interface |
| Frontend language | TypeScript | Typed frontend implementation |
| Frontend tooling | Vite | Development server and production build |
| Styling | Tailwind CSS | UI styling |
| Main API | Java 21, Spring Boot | Public application API and orchestration |
| Analysis service | Node.js, TypeScript, Express | Static source-code analysis |
| Parser / AST | TypeScript Compiler API | Parsing and traversing JavaScript/TypeScript syntax trees |
| Build tooling | Maven Wrapper | Reproducible Java builds without requiring global Maven |
| Package tooling | npm | JavaScript dependencies, scripts, tests, and builds |
| Version control | Git and GitHub | Branching, review, and collaboration |

### 3.2 Planned technologies (not yet part of the implemented MVP)

| Technology / capability | Intended role | Status |
|---|---|---|
| PostgreSQL | Persistent users, projects, scans, and findings | [ ] **Deferred** to Phase 4 planning |
| Redis | Caching, job coordination, or other justified performance needs | [ ] **Deferred**; use only when required |
| AI integration through the Java API | Optional contextual explanations and remediation guidance, isolated from deterministic Node rules | [ ] Planned in Phase 3; no provider or AI path is implemented |
| TypeScript `Program` / `TypeChecker` | Type-aware and symbol-aware static analysis rules | [ ] Phase 3 candidate |
| Background processing | Longer-running scans if real product needs justify it | [ ] Future design decision |

Do not add a technology merely because it is common in production architectures. Introduce it only when the product has a concrete need.

### 3.3 Explicitly deferred for the current MVP

- [ ] **Deferred:** Docker and Kubernetes; no current deployment requirement justifies them.
- [ ] **Deferred:** Kafka and RabbitMQ; synchronous scans are sufficient for the current workflow.
- [ ] **Deferred:** Premature microservices and a general-purpose plugin framework.
- [ ] **Deferred:** AI calls from the Node.js deterministic analyzer; AI assistance must use a separate Java-owned boundary.
- [ ] **Deferred:** Runtime execution of submitted frontend code; source remains analysis-only.
- [ ] **Deferred:** Cross-file/project-wide analysis until a concrete rule requires it.

---

## 4. Current architecture

### 4.1 High-level request flow

```text
React + TypeScript frontend
          |
          | HTTP request
          v
Java Spring Boot API (port 8080)
          |
          | Internal analysis request
          v
Node.js + TypeScript analysis engine (port 3001)
          |
          | Structured findings and scan summary
          v
Java API validates and returns response
          |
          v
Frontend displays scan results
```

**Important architectural rule:** The frontend communicates with the Java API. It does not call the Node.js analysis engine directly.

The Java API is the public application boundary. The Node.js service is responsible for deterministic source analysis.

**Planned AI boundary (not implemented):** Optional AI assistance will be orchestrated through a separate Java API integration boundary. It will not be added to the Node.js rule execution path or be required to complete a deterministic scan. The provider, request/response contract, user-consent interaction, and source-context scope remain design work.

### 4.2 Repository layout

The current repository is organized around these main areas:

```text
frontendguard/
├── frontend/                 # React + TypeScript + Vite application
├── backend/
│   └── java-api/              # Java 21 + Spring Boot API
├── analysis-engine/           # Node.js + TypeScript + Express analyzer
├── docs/                      # Project documentation
└── README.md
```

The exact internal file layout may evolve as the analysis engine is refactored. Preserve these major responsibility boundaries unless a documented architectural decision changes them.

### 4.3 Local development ports

| Component | Port | Notes |
|---|---:|---|
| Frontend | 5173 | Vite development server |
| Java API | 8080 | Spring Boot |
| Analysis engine | 3001 | Express; defaults to `127.0.0.1` |

### 4.4 Current service responsibilities

**Frontend**
- Presents the dashboard and scan workflow.
- Collects source files and selected categories.
- Calls the Java API.
- Displays findings, scan summaries, and partial-analysis warnings.
- Shows scan history held by the current application state.

**Java API**
- Exposes the public scan endpoint.
- Validates incoming requests and limits.
- Forwards scan requests to the analysis engine.
- Validates the analysis-engine response before returning it.
- Assigns/returns the public scan identifier and scan status.

**Analysis engine**
- Validates submitted source files and paths.
- Parses JavaScript/TypeScript source into ASTs.
- Applies deterministic rules.
- Produces structured findings and summary information.
- Enforces analysis-work and finding limits.
- Does not execute submitted source code.

**Planned AI assistance**
- The Java API will own any future provider integration and validate provider output against explicit schemas.
- AI explanations or remediation suggestions will be separate, clearly labelled assistance; deterministic findings and scan status remain authoritative and intact if AI is unavailable.
- Source may be sent to a provider only under explicit product consent and documented privacy/usage controls. Provider payloads, retention, and logging behavior must be reviewed before implementation.
- The AI integration must not modify submitted source or apply fixes automatically.
- None of these AI capabilities is implemented today.

---

## 5. Phase 1 — Application foundation and dashboard

**Status:** [x] Implemented and merged

### 5.1 Objective

Establish the application structure and deliver the initial dashboard experience before connecting a real scan pipeline.

### 5.2 Implemented

- [x] React + TypeScript + Vite frontend.
- [x] Tailwind CSS styling.
- [x] Java 21 + Spring Boot API foundation.
- [x] Node.js + TypeScript + Express analysis-service foundation.
- [x] Frontend development server configured for port `5173`.
- [x] Java API configured for port `8080`.
- [x] Analysis engine configured for port `3001`.
- [x] Java health endpoint: `GET /api/health`.
- [x] Analysis-engine health endpoint: `GET /health`.
- [x] Spring Boot Actuator health support.
- [x] CORS configuration.
- [x] Maven Wrapper.
- [x] Initial repository documentation.

### 5.3 Dashboard functionality

The dashboard includes:
- Overview.
- New Scan.
- Scan History.
- Settings.

Implemented UI elements include:
- [x] Dark-first responsive dashboard layout.
- [x] Sidebar navigation.
- [x] Scan-category selection.
- [x] Basic form validation.
- [x] Sample scan details.
- [x] Scan-details dialog.
- [x] Local UI state and settings toggles.
- [x] Sample scan history and overview data.

### 5.4 Phase 1 boundaries

At the end of Phase 1:
- The dashboard was primarily UI-driven.
- Scan data was sample/local state.
- The end-to-end static analysis workflow had not yet been connected.
- Persistent database-backed scan history was not implemented.

### 5.5 Delivery

- Phase 1 dashboard work was merged into `develop` through PR #2.
- Dashboard commit recorded in project history: `cd14dc7`.

---

## 6. Phase 2 — End-to-end static scan workflow

**Status:** [x] Implemented and merged

### 6.1 Objective

Connect the frontend, Java API, and Node.js analysis engine so a user can submit source files and receive real static-analysis findings.

### 6.2 Implemented request flow

1. User submits source files and selected categories in the frontend.
2. Frontend sends the request to the Java API.
3. Java validates the request and forwards it to the analysis engine.
4. Node.js validates, parses, and analyzes the source.
5. Node.js returns structured findings and summary information.
6. Java validates the response and returns the scan result.
7. Frontend displays findings and scan status.

### 6.3 Current implemented static-analysis rules

| Rule ID | What it detects | Category | Severity | Introduced |
|---|---|---|---|---|
| `no-console-log` | `console.log` usage | Code quality (`quality`) | Low | Phase 2 |
| `no-debugger` | `debugger` statements | Code quality (`quality`) | Medium | Phase 2 |
| `no-eval` | Direct and selected global `eval` usage | Security | Critical | Phase 2 |
| `img-alt` | JSX intrinsic image elements without an explicit `alt` attribute or a spread that could supply one | Accessibility | Medium | Phase 2 |
| `target-blank-rel` | JSX links with a statically known `_blank` target and a statically known unsafe or absent `rel` value | Security | Medium | Phase 2 |
| `react-dangerously-set-inner-html` | JSX use of `dangerouslySetInnerHTML` | Security | High | Phase 2 |
| `react-list-key` | JSX roots returned directly by common `.map()` callbacks without an explicit `key` or a spread that could supply one | Functional | Medium | Phase 3.1 |
| `react-event-handler-shape` | Direct calls passed to common JSX event-handler attributes | Functional | Medium | Phase 3.1 |
| `no-empty-catch` | Catch blocks with no meaningful statements; empty statements alone count as empty | Code quality (`quality`) | Low | Phase 3 follow-up after 3.2.1 |
| `react-state-mutation` | Direct state mutation followed by its matching setter call in the same lexical/control-flow path | Functional | High | Phase 3.2 |
| `react-effect-deps` | Component parameter/local references omitted from a literal `useEffect` dependency array, with nested lexical locals excluded | Functional | Medium | Phase 3.2 |
| `react-hooks-location` | Recognized Hook calls outside custom Hooks/components or inside conditional control flow; component returns include JSX, `null`, and `React.createElement` | Functional | High | Phase 3.2 |

These are syntax/AST-oriented checks, not complete semantic or exploitability analyses. Known limitations are documented in the Phase 3 audit section.

### 6.4 Parser behavior

- Uses the TypeScript Compiler API to parse JavaScript/TypeScript source into syntax trees.
- Supports `.js`, `.jsx`, `.mjs`, `.cjs`, `.ts`, `.tsx`, `.mts`, and `.cts` source files.
- Uses JSX parsing for `.jsx` and `.tsx`; JSX in `.js` or `.ts` is not enabled by the current extension-specific parser setup.
- Uses AST traversal rather than executing source code.
- Findings include a file path and 1-based line number.
- The current finding structure does not include a column number.

### 6.5 Request and resource limits

Current documented limits include:

- Maximum 20 files per scan.
- Maximum 1 MiB per file.
- Maximum 5 MiB combined source content.
- Express JSON body limit of 32 MiB.
- Java servlet request-body limit of 5 MiB, including chunked requests.
- Java-to-Node connection timeout of 3 seconds.
- Java-to-Node read timeout of 30 seconds.
- Finding and analysis-work budgets in the analysis engine.

The Java API validates the analysis-engine response, including expected fields, submitted paths, categories, line bounds, severities, summary counts, and truncation status.

### 6.6 Partial-analysis handling

The analysis engine can stop early when a configured finding or work budget is reached.

The response includes:
- `analysisStatus`: `complete` or `truncated`.
- `truncationReason`: `finding_limit`, `work_budget`, or `null`.
- `summary.filesAnalyzed`.

The frontend preserves this status and displays a warning when results are partial. A truncated scan must not be presented as a complete scan.

### 6.7 Product limitations recorded at the end of Phase 2

- Scan history is in-memory/session-level and is not persisted in a database.
- There is no user authentication or multi-user account system.
- There is no project/repository connection workflow.
- At the Phase 2 delivery point, functional and performance categories had no implemented rules. Functional rules were subsequently added in Phases 3.1 and 3.2 and are available through the API, but the dashboard still disables its functional-category control; performance still has no implemented rules.
- There is no AI-based analysis or automated code remediation.
- Static analysis is based on syntax and selected AST patterns; it is not yet a complete type-aware or data-flow analysis engine.

### 6.8 Verification and delivery

Recorded verification:
- Frontend build passed.
- Frontend tests: 8 passed.
- Analysis-engine build passed.
- Analysis-engine tests: 12 passed.
- Java `mvnw verify` passed, with 20 tests.
- `git diff --check` passed.
- Health checks and Java-to-Node connectivity were verified.
- A normal scan returned findings.
- A deliberately high-finding scan was truncated at the configured limit and the UI displayed the partial-analysis notice.

Delivery:
- Phase 2 was merged into `develop` through PR #3.
- Scan workflow commit: `b8809aa`.
- Merge commit on `develop`: `4f6aedd`.

---

## 7. Phase 3 — Analysis intelligence

**Status:** [ ] **In progress**

### 7.1 Objective

Phase 3 has two coordinated workstreams. Deterministic analysis remains the reproducible foundation, while optional AI-assisted explanations and remediation guidance are introduced through a separate Java-owned boundary as soon as the existing scan workflow and response contracts are confirmed stable. These workstreams can progress in parallel.

**Workstream A — Deterministic analysis**
- Improve React-aware functional analysis, accessibility and security detection, and performance detection.
- Expand AST and type-aware analysis only where justified by a concrete rule.
- Improve parser, resource-limit, and analysis reliability.
- Reduce false positives through focused tests and regression coverage.

**Workstream B — AI-assisted analysis**
- First audit the existing Java-to-Node scan workflow and response contracts against these stability criteria:
  - Java request validation and normalized analysis requests remain deterministic and compatible.
  - Java validates required analysis-response fields, submitted file paths, categories, line bounds, severities, totals, and truncation status.
  - Complete and truncated scans remain distinguishable and cannot become success-shaped partial results.
  - Timeouts and engine failures preserve stable HTTP/error behavior and do not expose submitted source.
  - Finding and work budgets remain intact, and source execution remains prohibited.
- If every stability criterion passes, proceed directly to designing the Java-owned AI integration boundary while Workstream A continues.
- If one or more criteria fail, fix only the blocking contract issues first, then rerun the stability audit.
- AI remains unimplemented until the provider boundary and representative functionality are implemented and verified.
- Establish a separate Java API integration boundary; do not call AI from deterministic Node rule execution.
- Start with optional contextual explanations for deterministic findings, then evaluate remediation guidance for developer review.
- Validate AI output against explicit schemas and label it separately from deterministic findings.
- Evaluate quality with representative, reviewed examples.
- Preserve deterministic scan results when the provider is unavailable.
- Define consent, privacy, source handling, and safe logging before sending source context to a provider.

The existing Java scan API, Java-to-Node analysis flow, response validation, and deterministic engine provide the current integration foundation. This does not mean an AI contract or provider integration already exists.

### 7.2 Phase 3 audit — current understanding

An audit of the analysis engine was completed. It was audit-only and did not change the repository.

The audit confirmed:
- The analyzer validates file count, supported extensions, unique safe relative paths, nonempty source, per-file size, and combined size.
- The analyzer uses the TypeScript Compiler API to create source files and traverses AST nodes.
- It does not currently use a TypeScript `Program`, `TypeChecker`, symbol/scope model, data-flow analysis, or project graph.
- Existing rules are AST-based but several are not scope-aware.
- Some JSX-oriented rules require `.jsx` or `.tsx`; JSX in `.js` or `.ts` is not necessarily parsed as JSX under the current extension-specific parser setup.
- Syntax diagnostics are not currently surfaced as a formal scan result or rejected by a defined malformed-source policy.
- The work budget counts tokens and visited AST nodes, but parsing itself cannot be interrupted mid-file.
- Traversal is synchronous and recursive, so pathological/deep syntax deserves explicit testing.
- Findings have a line number but no column.
- Findings have random UUIDs, so ordering may be deterministic while IDs are not byte-for-byte reproducible.

### 7.3 Known limitations of existing rules

These are known audit observations, not necessarily bugs that must all be fixed in one increment.

| Original Phase 2 rule | Known limitations / edge cases |
|---|---|
| `no-console-log` | Can report a locally shadowed `console`; aliases and destructuring are not comprehensively tracked. |
| `no-debugger` | Reports every debugger statement, including possible test/development-only code; no suppression/configuration system. |
| `no-eval` | Can report shadowed `eval`; aliases and some indirect/dynamic invocation forms are not covered. |
| `img-alt` | JSX-focused; when no explicit `alt` is present, any spread makes the effective attribute unknown and suppresses a finding; explicit empty/undefined `alt` is treated as present, and a later spread can override an explicit value. |
| `target-blank-rel` | JSX-focused; spread-affected target/rel values are reported only when explicit static attributes after the last spread establish an unsafe value; dynamic values are treated as unknown. |
| `react-dangerously-set-inner-html` | Detects the JSX sink pattern, not exploitability; it cannot establish whether content was sanitized and does not cover every DOM insertion API. |

Phase 3.1 and Phase 3.2 rules have their specific limitations recorded in their delivery sections below.

### 7.4 Phase 3 delivery plan

Phase 3 deterministic work is divided into the historical milestones below. The `.map()` and event-handler rules are completed Phase 3.1 foundation work; Phase 3.3 and 3.4 remain planned. AI-assisted analysis is a coordinated, separately bounded workstream and must not enter the Node.js rule path.

#### Phase 3.1 — React-aware foundation (executed)

- [x] Detect missing keys on common JSX roots returned directly from `.map()` callbacks.
- [x] Detect direct function calls supplied to common JSX event-handler attributes.
- [x] Add reusable AST helpers for callback return expressions, JSX roots, explicit keys, and event-handler expressions.
- [x] Cover positive and negative cases, fragments, parenthesized expressions, conditional/array returns, JavaScript JSX (`.jsx`), and TypeScript JSX (`.tsx`).
- [x] Preserve existing rules, category filtering, finding limits, work budgets, and response fields.
- [x] Verify malformed JSX follows the existing TypeScript parser-recovery behavior.
- [x] Verify the analysis-engine build, all 23 engine tests, Java `mvnw verify` (20 tests), and a live Java-to-Node scan returning both new findings.
- [x] Run `git diff --check`.
- [x] Keep Java DTOs, frontend types, API contracts, dependencies, and architecture unchanged.

Changed files for this increment:
- `analysis-engine/src/analysis/analyzer.ts`
- `analysis-engine/tests/analyze.test.ts`

Known limitations:
- `react-list-key` recognizes direct `.map()` calls with inline arrow/function callbacks; a spread on a returned root is treated as unknown and suppresses a missing-key finding. Key uniqueness and stability are not verified.
- Shorthand fragments cannot accept a key; findings recommend `<React.Fragment key={...}>`.
- `react-event-handler-shape` is heuristic: functions that intentionally return callbacks can be reported. It only inspects the supported event attributes implemented by the rule.
- The frontend functional-category control remains disabled under the existing UI design, so these rules are available to API callers selecting `functional`, but are not yet selectable in the dashboard.

#### Phase 3.1 follow-up — Rule correctness and test foundation

**Purpose:** Establish a dependable baseline before expanding the rule set.

**Historical clarification:** The `no-empty-catch` rule was delivered as a Phase 3 follow-up after the Phase 3.2.1 React analysis correctness hardening work. The follow-up heading is retained below for continuity with the existing implementation record, and this paragraph resolves the historical ordering.

Planned work:
- [x] Add focused positive and negative React-rule tests and retain regression coverage for the existing six rules.
- [x] Verify `.jsx` and `.tsx` React parsing cases, including reported line numbers.
- [x] Record the existing malformed-source behavior: TypeScript parser recovery may still produce findings; syntax diagnostics are not surfaced.
- [x] Add `no-empty-catch` as an AST-based rule.
- [x] Test empty, comments-only, and whitespace-only catch blocks.
- [x] Test that nonempty catch blocks are not reported.
- [x] Add multiple-catch and catch-rule line-number tests.
- [x] Extend catch-rule coverage across `.js`, `.mjs`, `.cjs`, `.ts`, `.mts`, and `.cts`.
- [ ] Investigate shadowing, aliases, spreads, and dynamic attributes without attempting to solve every limitation in this prompt.

Implemented rule:
- ID: `no-empty-catch`
- Category: Code quality (existing API category: `quality`)
- Severity: `low`
- Purpose: report `CatchClause` blocks containing no meaningful statements. Comments and whitespace do not count as statements; explicit empty statements (`;`) are no-ops and do not make a handler meaningful.

Verification for this follow-up:
- `analysis-engine`: `npm run build` passed.
- `analysis-engine`: `npm test` passed with 45 tests.
- Repository root: `git diff --check` passed.

Changed files:
- `analysis-engine/src/analysis/analyzer.ts`
- `analysis-engine/tests/analyze.test.ts`
- `docs/FRONTENDGUARD_PRODUCT_BLUEPRINT.md`

Known limitations:
- Any non-empty statement other than an explicit `EmptyStatement` suppresses the finding; the rule does not determine whether the code actually handles the error.
- JSX parsing remains enabled only for `.jsx` and `.tsx`; extension support was not changed by this rule.

**Next planned task:** Evaluate the narrow `no-obvious-unreachable-code` candidate from the rule backlog; it remains unimplemented.

#### Phase 3.2 — React functional correctness

**Status:** [x] Implemented and verified

Implemented rules:
- [x] `react-state-mutation`: report direct state-array mutators or state-object/property assignments only when lexical resolution confirms the binding and a later matching setter call in the same function/control-flow path.
- [x] `react-effect-deps`: report references to enclosing component parameters or direct function-body variable/function declarations omitted from a literal dependency array; nested callback declarations are scoped independently, and effects without an explicit array are ignored.
- [x] `react-hooks-location`: report recognized Hook calls outside a named custom Hook/recognized component, or under conditional, loop, or nested-block control flow; recognized component returns include JSX, `null`, and `React.createElement`.
- [x] Add positive, negative, location, shadowing, and incorrect-setter regression cases.
- [x] Verify functional-category filtering and finding-limit truncation for the new React rules.
- [x] Preserve the existing request/response contract and finding/work-budget handling.
- [x] At the initial Phase 3.2 delivery, verify `npm run build` and `npm test`; 31 tests passed, including the six original rules and both Phase 3.1 rules. Updated verification is recorded in Phase 3.2.1 below.

Changed files for this increment:
- `analysis-engine/src/analysis/analyzer.ts`
- `analysis-engine/tests/analyze.test.ts`

Known limitations:
- `react-state-mutation` recognizes direct or `React.useState` destructured bindings, selected mutating methods, and property/element assignments. It uses local lexical resolution and path association, but aliases, complex control flow, and deeply nested binding patterns are not resolved.
- `react-effect-deps` is deliberately a syntactic subset, not exhaustive-deps compatibility. It considers function parameters and direct function-body variable/function declarations, resolves callback-local shadows, recognizes simple identifier/property dependencies, excludes setters/refs, and recognizes a `const` `useCallback` with a literal empty dependency array as stable. It does not resolve import aliases, nested component scopes, or general symbols. It recognizes direct `useEffect` calls and `React.useEffect`.
- `react-hooks-location` recognizes custom Hooks by the `use` + uppercase naming convention and named components by an uppercase name plus JSX, `null`, or `React.createElement` return evidence. Anonymous components, aliased Hook imports, and uppercase utilities returning only `null` remain ambiguous.
- All three rules report potential issues; none proves a runtime defect. They do not use a TypeScript `Program`, `TypeChecker`, or cross-file analysis.

The analyzer must label uncertain React patterns as potential issues, not proven runtime failures.

#### Phase 3.2.1 — React analysis correctness hardening

**Status:** [x] Implemented and verified

- [x] Resolve state and setter references to their nearest lexical declarations; do not associate shadowed locals by matching names alone.
- [x] Require a later matching setter in the same function and control-flow path as the detected mutation.
- [x] Resolve effect callback references against nested lexical scopes so nested callback declarations cannot suppress independent outer references.
- [x] Treat a `const` binding from `useCallback(..., [])` as stable for this rule; do not infer stability for nonempty or nonliteral dependency arrays.
- [x] Recognize named component functions returning `null` or `React.createElement` in addition to JSX, without treating arbitrary capitalized functions as components solely by name.
- [x] Treat JSX spreads as unknown for missing `alt`, `key`, or `rel` conclusions where the effective attribute cannot be established.
- [x] Add focused regressions for shadowing, branch association, nested callbacks, callback stability, component return forms, spread attributes, and JavaScript/JSX/TypeScript/TSX syntax; confirm the defect tests failed before the fixes.
- [x] Preserve category filtering, finding limits, work-budget truncation, and line reporting.
- [x] Verify `npm run build`, all 38 `npm test` tests, and `git diff --check`.

Changed files:
- `analysis-engine/src/analysis/analyzer.ts`
- `analysis-engine/tests/analyze.test.ts`
- `docs/FRONTENDGUARD_PRODUCT_BLUEPRINT.md`

Remaining limitations:
- Lexical resolution is purpose-built for these rules, not a general JavaScript/TypeScript symbol table. Aliases, complex destructuring, and data-flow are not resolved.
- State mutation association is conservative and path-based; it does not prove runtime reachability or setter behavior.
- `useCallback` stability is inferred only for a `const` initialized by a direct recognized `useCallback` call with a literal empty dependency array. Other stable callbacks may still be reported.
- Component recognition remains heuristic. A capitalized ordinary function returning only `null` is indistinguishable from a null-rendering component without project/type context.
- Spreads suppress uncertain missing-attribute findings; explicit attribute values overridden by later spreads are not fully evaluated, and object spreads are not resolved.
- JSX/list-key checks still do not verify key uniqueness or stability.

#### Phase 3.3 — React accessibility and security

**Status:** [ ] Not started

Planned rules:
- [ ] `jsx-button-name`: identify supported cases where buttons may lack an accessible name.
- [ ] `jsx-control-label`: identify form controls without a statically identifiable accessible label.
- [ ] `jsx-invalid-aria`: validate supported literal ARIA roles and values.
- [ ] Improve React-related unsafe-rendering detection without claiming exploitability absent evidence.
- [ ] Test literal, dynamic, spread, and custom-component cases; document unsupported cases.

Prefer checks that can be made reliably from literal JSX attributes. Clearly identify heuristic cases and avoid over-reporting.

#### Phase 3.4 — Advanced analysis and reliability

**Status:** [ ] Not started

Planned candidate work, to be selected based on demonstrated value:
- [ ] Add a bounded TypeScript `Program`/`TypeChecker` path for rules that need symbols or types.
- [ ] Consider `no-unused-bindings`, narrow unsafe-type-assertion checks, or literal wildcard `postMessage` checks only with reliable tests.
- [ ] Improve parser diagnostics, malformed-source behavior, deep-nesting resilience, and boundary tests.
- [ ] Add finding confidence/evidence only if heuristic rules need it and Java/frontend support can be coordinated.
- [ ] Update rule documentation and tests with each verified change.

Deferred for this phase:
- [ ] **Deferred:** AI-based rule generation or AI calls in the deterministic engine. Optional AI assistance is planned only through the separate Java boundary in Workstream B.
- [ ] **Deferred:** Runtime execution of uploaded source.
- [ ] **Deferred:** Databases, Redis, queues, and container platforms without a demonstrated requirement.
- [ ] **Deferred:** Cross-file analysis until a concrete rule needs a bounded project model.
- [ ] **Deferred:** Broad taint-analysis claims and large batches of low-confidence performance heuristics.

#### Phase 3B — AI-assisted analysis

**Status:** [ ] Planned; boundary design can begin alongside Workstream A

- [ ] Audit the Java-to-Node scan workflow and response contracts against the explicit stability criteria in Section 7.1.
- [ ] If the audit passes, proceed directly to designing the Java-owned AI integration boundary while deterministic analysis continues.
- [ ] If the audit fails, address only the blocking contract issues, rerun the audit, and then proceed.
- [ ] Design a Java-owned, optional AI integration boundary without placing provider calls in Node rule execution.
- [ ] Define consent and privacy behavior, including what source context may be shared, provider retention expectations, and what must never be logged.
- [ ] Add schema-validated AI explanation output for deterministic findings, clearly separated and labelled in the product response/presentation.
- [ ] Preserve scan findings and deterministic availability when AI is disabled, declined, or unavailable.
- [ ] Evaluate output quality using representative examples and record uncertainty and failure cases.
- [ ] Add remediation guidance for developer review; do not apply code changes automatically.

No AI provider, AI endpoint, AI output schema, or AI-assisted finding is currently implemented. Any future API contract change must be deliberate, documented, and coordinated across Java and frontend consumers.

### 7.5 Additional rule backlog

The following is a candidate backlog, not a commitment that every item will be implemented.

Use `[x]` only for work implemented and verified; `[ ]` means planned or not yet implemented.

| Status | Candidate rule | Category | Priority / notes |
|---|---|---|---|
| [x] | `no-empty-catch` | Code quality (`quality`) | Low-severity AST rule; explicit empty statements are treated as no-op handlers |
| [ ] | `no-obvious-unreachable-code` | Code quality | Next candidate; obvious cases first and avoid broad control-flow claims |
| [x] | `react-list-key` | Functional | Implemented for common JSX returned directly from `.map()` callbacks; spreads are treated as unknown |
| [x] | `react-event-handler-shape` | Functional | Implemented for direct calls on supported JSX event attributes; heuristic |
| [ ] | `jsx-button-name` | Accessibility | Heuristic; needs careful accessible-name cases |
| [ ] | `jsx-control-label` | Accessibility | Start with simple, statically understandable JSX |
| [ ] | `jsx-invalid-aria` | Accessibility | Use maintained role/attribute/value metadata |
| [ ] | `no-unused-bindings` | Code quality | Requires TypeScript checker/symbol awareness |
| [ ] | `no-unsafe-type-assertion` | Code quality | Keep narrow; broad heuristics may be noisy |
| [x] | `react-state-mutation` | Functional | Implemented with lexical binding and same-path setter association; aliases remain unsupported |
| [ ] | `postmessage-wildcard-origin` | Security | Narrow literal check; potentially high confidence |
| [ ] | `no-unsafe-url-scheme` | Security | Requires source/sink and sanitization reasoning |
| [ ] | `no-unsanitized-dom-insertion` | Security | Must distinguish sinks from actual exploitability |
| [ ] | `no-hardcoded-secret` | Security | Pattern/entropy checks risk false positives |
| [x] | `react-effect-deps` | Functional | Implemented for lexical callback references and literal arrays; not exhaustive-deps compatible |
| [x] | `react-hooks-location` | Functional | Implemented for conditional/loop violations and named custom Hooks/components with supported return evidence |
| [ ] | `no-floating-promise` | Functional | Requires type and async-flow understanding |
| [ ] | `react-effect-cleanup` | Functional / Performance | Higher complexity and false-positive risk |
| [ ] | `react-effect-update-loop` | Functional / Performance | Higher complexity and false-positive risk |
| [ ] | `react-expensive-render` | Performance | Heuristic; only implement if precision is useful |
| [ ] | `react-unnecessary-rerender` | Performance | Requires deeper React semantics |
| [ ] | `jsx-image-optimization` | Performance | Potentially useful but context-dependent |
| [ ] | `react-virtualize-large-list` | Performance | Context-dependent; likely later |

### 7.6 Phase 3 quality gates

Before merging each major prompt:
- Build succeeds.
- Relevant tests pass.
- Existing rule behavior is not unintentionally changed.
- New rules have positive and negative tests.
- Category and severity metadata are correct.
- Finding paths and line numbers are valid.
- Limits and truncation behavior remain correct.
- Java API and frontend response contracts remain compatible.
- No submitted source is executed.
- `git diff --check` passes.
- Documentation matches the actual implementation.
- Agent report lists files changed, tests run, outcomes, and known limitations.

---

## 8. Phase 3 release milestone — Production readiness and public v1.0

**Status:** [ ] Not started

This dedicated release milestone follows Phase 3 and precedes Phase 4. It covers the minimum safe and supportable public v1.0 release; Phase 4 features must not unnecessarily delay it.

- [ ] Define production configuration and secrets management for the frontend, Java API, and analysis engine.
- [ ] Deploy all three applications with documented trust boundaries.
- [ ] Restrict public access to the analysis engine and establish secure Java-to-engine service communication.
- [ ] Finalize production CORS and environment configuration.
- [ ] Verify health checks, error handling, rate limiting, and resource protection at public boundaries.
- [ ] Review safe logging, submitted-source privacy, and data retention/deletion decisions.
- [ ] Define AI consent, privacy, and usage controls if AI assistance is included in the release.
- [ ] Run and record the required manual public end-to-end scan verification before public v1.0.
- [ ] Clearly communicate that scan history is currently in-memory and is not persistent across reloads or process restarts.

Deployment, production configuration, public service access, rate limiting, and these release checks are not implemented or verified by this documentation update.

Manual public end-to-end scan verification is a required v1.0 release gate. Recording the test scenario, environment, observed result, and limitations satisfies this gate; it does not require an automated Playwright suite.

---

## 9. Phase 4 — Product evolution

**Status:** [ ] Not started; scope to be refined after Phase 3 and the v1.0 release milestone

Phase 4 expands the product after public v1.0; these capabilities are not prerequisites for the initial release.

### 9.1 Planned capability areas

#### A. Persistence and project workflows

- [ ] PostgreSQL for users, projects, scans, findings, and settings.
- [ ] Replace in-memory/session-only scan history with persisted scan records.
- [ ] Define data ownership and retention behavior.
- [ ] Add migrations and repository/service boundaries in the Java API.
- [ ] Organize scans under projects; support repeat scans, comparisons, and regression tracking.

#### B. Deeper analysis and developer workflow

- [ ] Add grouping, filtering, sorting, prioritization, and exportable reports.
- [ ] Improve finding evidence and remediation guidance.
- [ ] Add deeper AI-assisted analysis after the Phase 3 optional assistance boundary has been evaluated.
- [ ] Add authentication and authorization.
- [ ] Add GitHub and repository integration.
- [ ] Add CI/CD, monitoring, and scalability capabilities as justified by real usage.

Redis, message queues, Docker, and Kubernetes remain conditional or deferred unless a concrete operational requirement justifies them. PostgreSQL, project persistence, authentication, GitHub integration, and these scalability technologies are not implemented.

---

## 10. Intended final product

The longer-term vision is a developer-facing frontend quality and safety platform.

A developer should be able to:
1. Create or select a project.
2. Submit frontend source or connect a supported source workflow.
3. Run a deterministic static analysis.
4. See categorized findings with file locations, severity, explanations, and evidence.
5. Understand which findings are definite patterns and which are heuristic suggestions.
6. Track scans over time and identify regressions.
7. Get contextual, clearly labelled AI-assisted explanations and remediation guidance when enabled.
8. Review and choose whether to apply suggested fixes.
9. Use the tool as part of an ongoing development or code-review workflow.

### 10.1 Intended analysis categories

- Code quality.
- Security.
- Accessibility.
- Functional correctness.
- Performance.

A category should only be advertised as supported when it has implemented rules and tests. A category with no implemented rules should remain clearly marked as planned/coming soon.

### 10.2 What the product should not claim without evidence

- That every detected issue is exploitable or definitely a bug.
- That the analyzer understands all JavaScript/TypeScript semantics.
- That a syntax-based security sink is necessarily vulnerable.
- That AI-generated fixes are guaranteed correct.
- That a scan is complete when resource limits caused truncation.
- That all categories are fully supported merely because the UI lists them.

### 10.3 Post-Phase 4 — Playwright and real-browser testing

Post-Phase 4, automated browser testing is optional/future work for validating user workflows and rendered behavior beyond unit and integration tests. It is not a prerequisite for the Phase 3 public v1.0 release.

- [ ] Define the critical end-to-end user journeys.
- [ ] Add deterministic Playwright coverage for scan submission, results, errors, and partial-analysis notices.
- [ ] Keep browser tests isolated from production data and external services.
- [ ] Document browser/runtime prerequisites and how to run the suite.

### 10.4 Deployment and production architecture

The dedicated Phase 3 release milestone above owns first-release deployment and operations. Post-release deployment evolution must preserve service boundaries, restrict analysis-engine network access, protect submitted source, and define logging, retention, secrets, and failure handling.

- [ ] Document the intended deployment environment and trust boundaries.
- [ ] Define secure service-to-service networking and configuration.
- [ ] Define source-code retention, privacy, and deletion behavior.
- [ ] Establish production monitoring, backup, recovery, and release procedures.
- [ ] Evaluate CI/CD and hosting only against agreed product requirements.

### 10.5 Testing strategy

- [ ] Unit-test rule behavior with positive, negative, and false-positive regression cases.
- [ ] Test malformed input, validation boundaries, resource budgets, and truncation deterministically.
- [ ] Test Java-to-analysis-engine contract handling and frontend result rendering.
- [ ] Add browser end-to-end tests after the critical workflows stabilize.
- [ ] Record exact verification commands and outcomes before marking milestones complete.

---

## 11. Engineering and collaboration workflow

### 11.1 Branching approach

Use a feature branch for each meaningful implementation increment. The established branch names include:

- `feature/dashboard_v1.0.0`
- `feature/scan-workflow_v1.0.0`
- `feature/analysis-engine_v1.0.0`

Use the repository's current branch and remote state as the source of truth before starting a new increment.

### 11.2 Coding-agent workflow

For each major prompt:
1. Start from the latest intended base branch.
2. Read this blueprint before making changes.
3. Give the coding agent one bounded implementation prompt and ask it to inspect the existing code first.
4. Preserve existing contracts unless a change is explicitly requested.
5. Do not mark planned work complete merely because it was discussed or code was written; check it off only after tests and acceptance criteria pass.
6. Record files changed, tests/builds executed, outcomes, limitations, and incomplete functionality.
7. Keep future plans separate from implemented functionality.
8. Never remove previously completed milestones without documenting and justifying the change.
9. Update the blueprint at the end of every major implementation prompt.
10. Review the diff and agent report, fix issues, and only then commit, push, or open a PR when requested and appropriate.

### 11.3 Windows development environment

The project is developed on Windows 11. Prefer PowerShell commands in instructions.

Repository path used in the local environment:

```powershell
C:\Users\KIIT\OneDrive\Documents\PROJECTS\Forntend Guard\frontendguard
```

Use the checked-in Maven Wrapper (`mvnw.cmd`) rather than assuming a globally installed Maven executable.

### 11.4 General verification commands

Run commands from the relevant project directory.

Frontend:
```powershell
npm run build
```

Analysis engine:
```powershell
npm run build
npm run test:analysis
```

Java API:
```powershell
.\mvnw.cmd verify
```

Repository hygiene:
```powershell
git diff --check
git status
```

Only run scripts that actually exist in the relevant package. If script names change, inspect `package.json` and update this document.

Verification is part of the task acceptance criteria. Record the exact commands and pass/fail results in the corresponding milestone before changing its checkbox to `[x]`.

---

## 12. Current implementation status

This section should be updated at the end of every major prompt.

| Area | Current status |
|---|---|
| Frontend dashboard | [x] Implemented |
| Frontend-to-Java scan integration | [x] Implemented |
| Java-to-Node analysis integration | [x] Implemented |
| Initial AST-based rules | [x] Implemented |
| Input limits and validation | [x] Implemented |
| Finding/work-budget truncation | [x] Implemented |
| Partial-analysis UI | [x] Implemented |
| Phase 3.1 React-aware rules (`react-list-key`, `react-event-handler-shape`) | [x] Implemented and verified |
| Phase 3 follow-up rule (`no-empty-catch`, delivered after 3.2.1) | [x] Implemented and verified |
| Phase 3.2 React functional rules (`react-state-mutation`, `react-effect-deps`, `react-hooks-location`) | [x] Implemented and verified |
| Phase 3.2.1 React analysis correctness hardening | [x] Implemented and verified |
| Java-owned AI assistance boundary | [ ] Planned; not implemented |
| Phase 3 accessibility/security and advanced analysis expansion | [ ] In progress |
| Phase 3 production/public-v1 release milestone | [ ] Not started |
| Persistent database | [ ] Not implemented |
| Authentication | [ ] Not implemented |
| Project management | [ ] Not implemented |
| Type-aware analysis | [ ] Not implemented |
| Rule registry refactor | [ ] Not implemented / under consideration |
| Remaining Phase 3 rule expansion | [ ] **In progress** |
| AI-assisted contextual explanations and remediation guidance | [ ] Planned; not implemented |
| Automated remediation | [ ] Not implemented |
| CI/repository integration | [ ] Not implemented |

### 12.1 Immediate next task

Immediate AI work: audit the existing Java-to-Node scan workflow and response contracts against the explicit stability criteria in Section 7.1. If it passes, proceed directly to designing the separate Java-owned AI boundary while continuing deterministic Phase 3 analysis; if it fails, address only the blocking contract issues and rerun the audit. The next narrow deterministic candidate remains `no-obvious-unreachable-code`; it is not implemented.

- [ ] Confirm Java/Node scan workflow and response contracts as the stable baseline for optional assistance.
- [ ] Define source-context consent, provider privacy, safe logging, schema validation, and graceful provider failure before implementation.
- [ ] Define reliable syntactic cases and false-positive boundaries.
- [ ] Add focused positive and negative tests before implementing.
- [ ] Preserve category filtering, finding/work limits, and existing API behavior.
- [ ] Run the analysis-engine build and complete test suite.
- [ ] Inspect the diff and update this blueprint only after verification.

---

## 13. Decision log

| Decision | Rationale |
|---|---|
| Use React + TypeScript for the frontend | Typed, maintainable frontend development |
| Use Java 21 + Spring Boot as the public API | Keep Java as the central application/API layer |
| Use Node.js + TypeScript for static analysis | Leverage the TypeScript parser and AST for JavaScript/TypeScript source |
| Frontend calls Java, not Node directly | Maintain a clear public API boundary |
| Start with deterministic static analysis | Repeatable, testable, explainable findings |
| Develop a hybrid analysis product | Keep deterministic checks reproducible and add optional, clearly labelled AI assistance through a separate Java-owned boundary |
| Do not execute submitted source code | Keep scanning static and avoid running untrusted user code |
| Keep Phase 2 scan history in memory for now | Avoid premature persistence/infrastructure |
| Defer PostgreSQL and Redis | Add infrastructure when product requirements justify it |
| Avoid premature microservices and queues | Keep the MVP straightforward to build and debug |
| Prefer fewer high-confidence rules | Reduce noisy findings and build user trust |
| Introduce a small rule registry only when useful | Improve maintainability without overengineering |
| Add type-aware analysis for rules that need it | Avoid paying the complexity cost for simple syntax rules |
| Keep AI outside the Node.js deterministic scan path | Preserve predictable findings and isolate AI uncertainty; provider failure must not block deterministic scans |

---

## 14. How to maintain this document

This file is the product-level source of truth. Update it whenever a major implementation decision or phase milestone changes.

After each major prompt:
- Move completed items from planned to implemented.
- Record new rule IDs, categories, severities, and limitations.
- Record meaningful API or architecture changes.
- Update the current implementation status.
- Record test/build outcomes.
- Record deferred work and the reason for deferring it.
- Update the immediate next task.

Do not record an item as implemented merely because it appears in a plan or coding-agent prompt. It becomes implemented only after the code exists and has been verified.

For detailed implementation notes, keep focused documents in `docs/` and link them from this blueprint. This document should preserve the overall vision and decisions without becoming a dump of every code change.

---

## 15. Final product acceptance checklist

These are product-level acceptance goals, not claims about the current MVP. Check an item only when its scope has been defined, implementation is complete, and relevant verification has passed.

- [ ] Users can analyze supported frontend projects through the Java API without executing submitted code.
- [ ] Findings provide validated locations, severity, explanation, and actionable guidance.
- [ ] Supported analysis categories are backed by implemented and tested rules; unsupported categories are clearly identified.
- [ ] Complete and truncated scans are distinguished accurately throughout the service flow and UI.
- [ ] Resource limits, validation, and error handling are tested at service boundaries.
- [ ] Scan history and project workflows meet the finalized product requirements.
- [ ] Security, accessibility, functional, and performance claims are scoped to demonstrated analyzer capabilities.
- [ ] Any AI-generated explanations or remediation suggestions are clearly distinguished from deterministic findings and remain user-reviewed.
- [ ] Testing, deployment, privacy, and operational requirements are documented and verified before launch.
