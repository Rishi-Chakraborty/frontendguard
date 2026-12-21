# Roadmap

FrontendGuard is a hybrid frontend quality and safety platform. Deterministic
static analysis is the reproducible foundation; optional AI assistance will
provide contextual explanations and remediation guidance without replacing
deterministic findings.

The [product blueprint](FRONTENDGUARD_PRODUCT_BLUEPRINT.md) is the authoritative
source for the implemented rule inventory, historical delivery notes, test
results, and known limitations. This roadmap describes direction, not
unverified implementation.

## Phase 1 — Foundation and dashboard

**Status: Complete**

- Establish the React, TypeScript, Vite, and Tailwind frontend.
- Establish the Java 21 / Spring Boot API and Node.js / TypeScript analysis
  service foundations.
- Deliver the initial dashboard and navigation.
- Add health checks and local development configuration.

Preserve the implementation history in the product blueprint (including
dashboard commit `cd14dc7` and PR #2).

## Phase 2 — End-to-end deterministic scanning

**Status: Complete**

- Connect the frontend to the Java API and Java to the Node.js analysis engine.
- Validate submitted paths, content, categories, API responses, and resource
  limits.
- Parse source into ASTs without executing it.
- Return structured deterministic findings, severity summaries, and explicit
  complete/truncated status.
- Display findings and partial-analysis warnings in the frontend.

Preserve the verified delivery record and commit/PR references in the product
blueprint (`b8809aa`, merge `4f6aedd`, PR #3). Scans are synchronous and scan
history is in-memory; no database persistence is present.

## Phase 3 — Analysis intelligence

**Status: In progress; two coordinated workstreams**

### Workstream A — Deterministic analysis

Continue improving accuracy and useful coverage while keeping static
analysis deterministic:

- React-aware functional correctness, accessibility, and security analysis.
- Accessibility and security checks beyond the existing initial rules.
- Performance detection, only where static evidence is useful and reliable.
- Advanced AST and type-aware analysis where justified by a concrete rule.
- Parser, resource-limit, and analysis reliability.
- False-positive reduction, representative edge cases, and regression tests.

The completed React-aware and React functional milestones, plus the
`no-empty-catch` follow-up, are recorded in the product blueprint. Further
accessibility/security expansion, advanced analysis, and performance rules
remain planned. Do not describe a category as supported unless it has
implemented and tested detection.

### Workstream B — AI-assisted analysis

Immediate AI work begins with an audit of the existing Java-to-Node scan workflow
and response contracts against explicit stability criteria:

- Java request validation and normalized analysis requests remain deterministic
  and compatible.
- Java validates required analysis-response fields, submitted file paths,
  categories, line bounds, severities, totals, and truncation status.
- Complete and truncated scans remain distinguishable and cannot become
  success-shaped partial results.
- Timeouts and engine failures preserve stable HTTP/error behavior and do not
  expose submitted source.
- Finding and work budgets remain intact, and source execution remains
  prohibited.

If every criterion passes, proceed directly to designing the Java-owned AI
integration boundary while deterministic analysis continues. If the audit fails,
address only the blocking contract issues, rerun the audit, and then proceed.
This is a stability gate, not an indefinite deferral.

- Establish a separate Java API integration boundary for optional AI
  assistance.
- Start with contextual explanations for deterministic findings; evaluate
  remediation guidance for developer review.
- Validate provider output against explicit schemas.
- Clearly distinguish AI-generated assistance from deterministic findings.
- Evaluate quality with representative examples and capture uncertainty and
  failure cases.
- Preserve deterministic scan results when AI is declined, disabled, or
  unavailable.
- Define consent, source-context scope, privacy, provider usage, and safe
  logging before any source is sent to a provider.
- Never apply suggested code changes automatically.

AI is not implemented. Do not add AI calls to the deterministic Node.js rule
execution path or make deterministic scanning depend on a provider.
AI becomes implemented only when actual provider integration and representative
behavior are delivered and verified.

## Phase 3 release and deployment milestone — Public v1.0 readiness

**Status: Planned; immediately after Phase 3 and before Phase 4**

This is a dedicated release milestone. Phase 4 features must not unnecessarily
delay the first public v1.0 release.

- Define production configuration and secrets management.
- Deploy the frontend, Java API, and analysis engine with documented trust
  boundaries.
- Restrict public access to the analysis engine and secure Java-to-engine
  communication.
- Finalize production CORS and environment configuration.
- Verify health checks, error handling, rate limiting, and resource protection.
- Review safe logging, submitted-source privacy, and data retention/deletion.
- Add AI consent, privacy, and usage controls if AI is included in the release.
- Perform and record the required manual public end-to-end scan verification.
- Clearly disclose that scan history is currently in-memory and not persistent.

Deployment and production readiness are not currently implemented or verified.
Manual public end-to-end verification is a required v1.0 release gate. The
recorded scenario, environment, observed result, and limitations may be
documented without an automated browser suite.

## Phase 4 — Product evolution

**Status: Planned**

- PostgreSQL persistence, migrations, and data-retention decisions.
- Project management and persistent scan history.
- Scan comparisons, reports, and improved developer workflows.
- Deeper AI-assisted analysis after the Phase 3 assistance boundary has been
  evaluated.
- Authentication and authorization.
- GitHub/repository integration.
- CI/CD, monitoring, and scalability as justified by real usage.

Redis, message queues, Docker, and Kubernetes are conditional or deferred until
a concrete requirement justifies them. These Phase 4 features are not
prerequisites for public v1.0.

## Post-Phase 4 — Real-browser testing

Automated Playwright integration is optional/future work and may be evaluated
after Phase 4, after product workflows stabilize. It is not a prerequisite for
the Phase 3 public v1.0 release:

- Define critical end-to-end journeys.
- Cover scan submission, results, errors, and partial-analysis notices.
- Isolate browser tests from production data and external providers.
- Document browser/runtime prerequisites and commands.

No Playwright integration is currently implemented.
