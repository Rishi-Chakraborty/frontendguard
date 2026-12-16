# FrontendGuard — Product Blueprint & Single Source of Truth

> **Document purpose:** Preserve the product vision, architecture decisions, technology choices, implementation history, current state, and future roadmap in one maintained reference.
>
> **Status:** Living document<br>
> **Last updated:** 16 December 2026<br>
> **Current implementation stage:** Phase 3 — Static Analysis Engine Expansion<br>
> **Current working branch (expected):** `feature/analysis-engine_v1.0.0`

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
| Phase 3.3 | React accessibility and security | [ ] |
| Phase 3.4 | Advanced analysis and reliability | [ ] |
| Phase 4 | Product completion and pre-launch readiness | [ ] |
| Post Phase 4 | Playwright and real-browser testing | [ ] |

---

## 1. Product overview

### 1.1 What we are building

**FrontendGuard** is a developer-focused tool that analyzes frontend source code and identifies common problems before they reach production.

The initial focus is on common bugs, code-quality problems, security risks, accessibility issues, and eventually performance problems in modern frontend applications. A key use case is reviewing frontend code produced with AI coding assistants or through “vibe coding”, where code can look correct while still containing subtle defects or unsafe patterns.

FrontendGuard is intended to grow from a dependable static-analysis MVP into a more capable analysis and prevention platform.

### 1.2 Product objective

The product has two connected objectives:

1. **Detection:** Find likely issues in submitted frontend source code and explain where they occur.
2. **Prevention and improvement:** Help developers understand, prioritize, and fix issues before they become defects.

The long-term analysis approach is **hybrid**:
- Deterministic static analysis for repeatable, explainable checks.
- AI-assisted analysis and guidance as a later capability, not a replacement for reliable deterministic rules.

### 1.3 Intended users

- Frontend developers.
- Full-stack developers working on React applications.
- Developers reviewing AI-generated frontend code.
- Small engineering teams that want a lightweight code-quality safety net.

### 1.4 Product principles

- Findings should be explainable and actionable.
- Prefer high-confidence rules over a large number of noisy rules.
- Never execute submitted source code as part of static analysis.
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
| AI model integration | Deeper explanations, contextual review, and remediation assistance | [ ] Planned future capability |
| TypeScript `Program` / `TypeChecker` | Type-aware and symbol-aware static analysis rules | [ ] Phase 3 candidate |
| Background processing | Longer-running scans if real product needs justify it | [ ] Future design decision |

Do not add a technology merely because it is common in production architectures. Introduce it only when the product has a concrete need.

### 3.3 Explicitly deferred for the current MVP

- [ ] **Deferred:** Docker and Kubernetes; no current deployment requirement justifies them.
- [ ] **Deferred:** Kafka and RabbitMQ; synchronous scans are sufficient for the current workflow.
- [ ] **Deferred:** Premature microservices and a general-purpose plugin framework.
- [ ] **Deferred:** AI calls in the deterministic scan path.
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
| `no-empty-catch` | Catch blocks with no meaningful statements; empty statements alone count as empty | Code quality (`quality`) | Low | Phase 3.1 follow-up |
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
- At the Phase 2 delivery point, functional and performance categories had no implemented rules. Functional rules were subsequently added in Phases 3.1 and 3.2; performance still has no implemented rules. The dashboard continues to disable unsupported categories.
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

## 7. Phase 3 — Static analysis engine expansion

**Status:** [ ] **In progress**

### 7.1 Objective

Turn the initial set of working rules into a more reliable, maintainable, and useful static-analysis engine.

Phase 3 is about **analysis quality and rule coverage**, not adding AI or infrastructure prematurely.

The main goals are:
1. Improve rule correctness and reduce false positives.
2. Expand useful code-quality, functional, accessibility, and security checks.
3. Introduce a small, maintainable rule organization.
4. Add type-aware analysis only where a rule needs it.
5. Improve parser, validation, and test coverage.
6. Keep existing API contracts stable unless a change is justified and deliberately coordinated.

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

Phase 3 is divided into four milestones. Check off individual work only after it has passed its stated tests and acceptance criteria. The current `.map()` and event-handler rules are Phase 3.1 foundation work; the remaining areas below are planned.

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
- [ ] **Deferred:** AI-based rule generation or AI analysis in the deterministic engine.
- [ ] **Deferred:** Runtime execution of uploaded source.
- [ ] **Deferred:** Databases, Redis, queues, and container platforms without a demonstrated requirement.
- [ ] **Deferred:** Cross-file analysis until a concrete rule needs a bounded project model.
- [ ] **Deferred:** Broad taint-analysis claims and large batches of low-confidence performance heuristics.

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

## 8. Phase 4 — Product evolution beyond the static-analysis MVP

<badge color="info">Planned — scope not yet finalized</badge>

**Status:** [ ] Not started

### 8.1 Objective

Evolve FrontendGuard from a local source-submission scanner into a more complete developer product that supports persistent work, richer analysis, and practical remediation.

Phase 4 is intentionally high-level. Its detailed scope should be decided after Phase 3 reveals what the static-analysis engine can reliably support.

### 8.2 Proposed capability areas

#### A. Persistent application data

Potential implementation:
- [ ] PostgreSQL for users, projects, scan records, findings, and settings.
- [ ] Replace in-memory/session-only scan history with persisted scan records.
- [ ] Define data ownership and retention behavior.
- [ ] Add migrations and repository/service boundaries in the Java API.

Do not introduce Redis unless a demonstrated caching, coordination, or performance requirement exists.

#### B. Projects and repeatable scans

Potential implementation:
- [ ] Organize scans under projects.
- [ ] Re-run scans for the same project.
- [ ] Compare results between scans.
- [ ] Track newly introduced, resolved, and recurring findings.
- [ ] Provide useful scan history and project-level summaries.

#### C. Better developer workflow

Potential implementation:
- [ ] More useful finding details and remediation guidance.
- [ ] Grouping, filtering, sorting, and prioritization.
- [ ] Explain why a finding matters and what evidence triggered it.
- [ ] Support exportable reports.
- [ ] Consider repository/CI integration only after the core workflow is stable.

#### D. AI-assisted analysis and remediation

Potential implementation:
- [ ] Use AI to explain findings in context.
- [ ] Suggest safer code changes or remediation steps.
- [ ] Review code patterns that deterministic rules cannot confidently classify.
- [ ] Clearly separate deterministic findings from AI-generated suggestions.
- [ ] Require user review before applying any code change.
- [ ] Display uncertainty and avoid presenting AI suggestions as guaranteed fixes.

The deterministic analyzer remains the foundation. AI should add context and assistance rather than silently replace explainable checks.

#### E. Hybrid analysis strategy

Potential long-term model:
1. Deterministic rules identify concrete patterns.
2. Type-aware or project-aware analysis handles cases that require semantic context.
3. AI assists with explanation, prioritization, and carefully bounded suggestions.
4. The user remains in control of accepting and applying changes.

### 8.3 Possible Phase 4 order

A sensible order to evaluate after Phase 3:
1. [ ] Finalize product requirements and data model.
2. [ ] Add PostgreSQL persistence and migrations.
3. [ ] Add project and persistent scan-history workflows.
4. [ ] Add scan comparison and useful reporting.
5. [ ] Add AI-assisted explanation/remediation behind clear boundaries.
6. [ ] Evaluate CI/repository integrations based on user value.

This is a proposed order, not a claim that these features have already been designed or implemented.

---

## 9. Intended final product

The longer-term vision is a developer-facing frontend quality and safety platform.

A developer should be able to:
1. Create or select a project.
2. Submit frontend source or connect a supported source workflow.
3. Run a deterministic static analysis.
4. See categorized findings with file locations, severity, explanations, and evidence.
5. Understand which findings are definite patterns and which are heuristic suggestions.
6. Track scans over time and identify regressions.
7. Get contextual remediation guidance, potentially AI-assisted.
8. Review and choose whether to apply suggested fixes.
9. Use the tool as part of an ongoing development or code-review workflow.

### 9.1 Intended analysis categories

- Code quality.
- Security.
- Accessibility.
- Functional correctness.
- Performance.

A category should only be advertised as supported when it has implemented rules and tests. A category with no implemented rules should remain clearly marked as planned/coming soon.

### 9.2 What the product should not claim without evidence

- That every detected issue is exploitable or definitely a bug.
- That the analyzer understands all JavaScript/TypeScript semantics.
- That a syntax-based security sink is necessarily vulnerable.
- That AI-generated fixes are guaranteed correct.
- That a scan is complete when resource limits caused truncation.
- That all categories are fully supported merely because the UI lists them.

### 9.3 Post-Phase 4 — Playwright and real-browser testing

Post-Phase 4, evaluate browser-level testing to validate user workflows and rendered behavior beyond unit and integration tests.

- [ ] Define the critical end-to-end user journeys.
- [ ] Add deterministic Playwright coverage for scan submission, results, errors, and partial-analysis notices.
- [ ] Keep browser tests isolated from production data and external services.
- [ ] Document browser/runtime prerequisites and how to run the suite.

### 9.4 Deployment and production architecture

Deployment design is intentionally deferred until product and operational requirements are known. Any deployment must preserve service boundaries, restrict analysis-engine network access, protect submitted source, and define logging, retention, secrets, and failure handling.

- [ ] Document the intended deployment environment and trust boundaries.
- [ ] Define secure service-to-service networking and configuration.
- [ ] Define source-code retention, privacy, and deletion behavior.
- [ ] Establish production monitoring, backup, recovery, and release procedures.
- [ ] Evaluate CI/CD and hosting only against agreed product requirements.

### 9.5 Testing strategy

- [ ] Unit-test rule behavior with positive, negative, and false-positive regression cases.
- [ ] Test malformed input, validation boundaries, resource budgets, and truncation deterministically.
- [ ] Test Java-to-analysis-engine contract handling and frontend result rendering.
- [ ] Add browser end-to-end tests after the critical workflows stabilize.
- [ ] Record exact verification commands and outcomes before marking milestones complete.

---

## 10. Engineering and collaboration workflow

### 10.1 Branching approach

Use a feature branch for each meaningful implementation increment. The established branch names include:

- `feature/dashboard_v1.0.0`
- `feature/scan-workflow_v1.0.0`
- `feature/analysis-engine_v1.0.0`

Use the repository's current branch and remote state as the source of truth before starting a new increment.

### 10.2 Coding-agent workflow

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

### 10.3 Windows development environment

The project is developed on Windows 11. Prefer PowerShell commands in instructions.

Repository path used in the local environment:

```powershell
C:\Users\KIIT\OneDrive\Documents\PROJECTS\Forntend Guard\frontendguard
```

Use the checked-in Maven Wrapper (`mvnw.cmd`) rather than assuming a globally installed Maven executable.

### 10.4 General verification commands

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

## 11. Current implementation status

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
| Phase 3.1 follow-up rule (`no-empty-catch`) | [x] Implemented and verified |
| Phase 3.2 React functional rules (`react-state-mutation`, `react-effect-deps`, `react-hooks-location`) | [x] Implemented and verified |
| Phase 3.2.1 React analysis correctness hardening | [x] Implemented and verified |
| Persistent database | [ ] Not implemented |
| Authentication | [ ] Not implemented |
| Project management | [ ] Not implemented |
| Type-aware analysis | [ ] Not implemented |
| Rule registry refactor | [ ] Not implemented / under consideration |
| Remaining Phase 3 rule expansion | [ ] **In progress** |
| AI-assisted analysis | [ ] Not implemented |
| Automated remediation | [ ] Not implemented |
| CI/repository integration | [ ] Not implemented |

### 11.1 Immediate next task

Planned: evaluate `no-obvious-unreachable-code` as the next narrow Phase 3 rule. It is not implemented.

- [ ] Define reliable syntactic cases and false-positive boundaries.
- [ ] Add focused positive and negative tests before implementing.
- [ ] Preserve category filtering, finding/work limits, and existing API behavior.
- [ ] Run the analysis-engine build and complete test suite.
- [ ] Inspect the diff and update this blueprint only after verification.

---

## 12. Decision log

| Decision | Rationale |
|---|---|
| Use React + TypeScript for the frontend | Typed, maintainable frontend development |
| Use Java 21 + Spring Boot as the public API | Keep Java as the central application/API layer |
| Use Node.js + TypeScript for static analysis | Leverage the TypeScript parser and AST for JavaScript/TypeScript source |
| Frontend calls Java, not Node directly | Maintain a clear public API boundary |
| Start with deterministic static analysis | Repeatable, testable, explainable findings |
| Use a hybrid long-term analysis approach | Combine deterministic checks with later contextual assistance |
| Do not execute submitted source code | Keep scanning static and avoid running untrusted user code |
| Keep Phase 2 scan history in memory for now | Avoid premature persistence/infrastructure |
| Defer PostgreSQL and Redis | Add infrastructure when product requirements justify it |
| Avoid premature microservices and queues | Keep the MVP straightforward to build and debug |
| Prefer fewer high-confidence rules | Reduce noisy findings and build user trust |
| Introduce a small rule registry only when useful | Improve maintainability without overengineering |
| Add type-aware analysis for rules that need it | Avoid paying the complexity cost for simple syntax rules |
| Keep AI outside the deterministic scan path initially | Preserve predictable results and isolate AI uncertainty |

---

## 13. How to maintain this document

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

## 14. Final product acceptance checklist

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
