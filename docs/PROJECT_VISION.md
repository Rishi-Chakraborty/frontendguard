# Project Vision

## Purpose

FrontendGuard is a **hybrid frontend quality and safety platform**. It helps
developers review JavaScript and TypeScript frontend source for functional
bugs, code-quality problems, accessibility barriers, security risks, and
performance issues.

The foundation is deterministic static analysis: repeatable, testable checks
that report evidence and source locations without executing submitted code.
An optional AI assistance layer is planned to add contextual explanations and
remediation guidance. AI complements the deterministic results; it does not
replace rules or silently turn suggestions into findings.

## Target users

- Frontend developers who want practical feedback while building
- Small product teams that need repeatable quality checks
- Developers learning frontend engineering
- Teams adopting AI-generated code who want an additional quality and safety
  review

## Product direction

FrontendGuard will develop in coordinated tracks:

1. Improve deterministic analysis quality, coverage, reliability, and
   false-positive resistance.
2. Audit the Java-to-Node scan workflow and response contracts against explicit
   stability criteria. If the audit passes, allow design of the separate
   Java-owned AI boundary to proceed alongside deterministic Phase 3 work;
   if it fails, address only the blocking contract issues before proceeding.
   AI integration is not required to be completed or included in the initial
   public v1.0 release.
3. Prepare a safe, supportable public v1.0 release after Phase 3, without
   requiring Phase 4 persistence or account features first.
4. Evolve toward project workflows, persistent scan history, richer reports,
   deeper AI assistance, and repository integrations in Phase 4.

AI integration is planned behind a separate Java API boundary. It must not be
added to the deterministic Node.js rule execution path. The provider,
contracts, user-consent experience, and source-context scope are not yet
implemented or finalized.

## Current implementation

The repository currently contains a React/TypeScript/Vite frontend, a Java 21
Spring Boot API, and a Node.js/TypeScript/Express analysis engine. The frontend
communicates only with Java; Java validates and forwards scans to Node. The
engine parses submitted JavaScript/TypeScript and returns deterministic,
structured findings. Submitted source is not executed.

The engine currently implements twelve rules across code quality,
accessibility, security, and functional categories. The frontend currently
enables code quality, accessibility, and security; the functional-category
control remains disabled there, although the API and engine have functional
rules. Performance has no implemented rule and remains unsupported. Scan
history is in browser memory and is lost on reload. There is no AI integration,
database persistence, authentication, deployment, or automatic remediation.

## Product principles

- Deterministic analysis remains the reproducible foundation.
- Prefer useful, high-confidence findings over noisy rule counts.
- Do not claim category coverage without implemented and tested functionality.
- Never execute submitted source as part of static analysis.
- Keep deterministic findings distinct from heuristic or AI-generated guidance.
- Validate AI output against explicit schemas and label it as assistance.
- Developers review and approve remediation; never change source automatically.
- Preserve deterministic scanning when AI is disabled or unavailable.
- Source-code privacy, consent, safe logging, and retention decisions are
  mandatory considerations before any provider receives source context.
- Avoid premature infrastructure and preserve service boundaries.

See the [product blueprint](FRONTENDGUARD_PRODUCT_BLUEPRINT.md) for the
authoritative implementation inventory, phase status, known limitations, and
verification history.
