# Architecture

## Applications and responsibilities

### React frontend

`frontend/` contains the browser application, built with React, TypeScript,
Vite, and Tailwind CSS. It will own the dashboard, project management, scan
initiation, findings, and report presentation. The frontend is preserved as a
minimal scaffold; no dashboard or API client is implemented yet.

### Java core API

`backend/java-api/` is a single Spring Boot application using Java 21. It is
the intended owner of application business logic and, as functionality is
added, project management, scan orchestration and lifecycle, findings, reports,
and future authentication and authorization.

The current Java API only provides health endpoints and local-development CORS
configuration. Controllers and DTOs are present for the health contract; the
service, repository, entity, exception, and integration packages are reserved
for their first concrete feature and contain no placeholder business logic.

### Node.js analysis engine

`analysis-engine/` is an independently runnable Express and TypeScript service.
It will own source-code analysis, JavaScript/TypeScript parsing, rule-based
checks, accessibility and performance analysis, and later AI-assisted
capabilities. At this stage it exposes only `GET /health`; no detection rules
are implemented.

## Service communication contract

The intended initial request flow is:

1. The React app sends JSON requests to the Java API.
2. The Java API validates and manages project and scan workflows.
3. For a scan, the Java API calls the analysis engine over internal HTTP.
4. The analysis engine analyzes submitted source and returns structured JSON
   findings.
5. The Java API validates and processes the result, and later persists it.
6. The React app retrieves and displays scan status and findings through the
   Java API.

Use synchronous HTTP for the initial integration; do not add a message broker.
The eventual analysis request and response schemas should be versioned and
documented before implementation. A finding should have stable identifiers,
rule IDs, severity, message, and optional source location and remediation
guidance. The Java API should expose a consistent JSON contract to the
frontend, independent of the analysis engine's internal implementation.

### API conventions

- Java API health: `GET /api/health`
- Future Java business endpoints: `/api/v1/...`
- Analysis engine health: `GET /health`
- JSON request and response bodies, standard HTTP status codes, explicit input
  validation, and consistent error response shapes
- Local Java API port `8080`; analysis engine port `3001`; frontend port `5173`
- Java API settings use `JAVA_API_PORT`, `FRONTEND_ORIGIN`, and
  `ANALYSIS_ENGINE_URL` (default `http://127.0.0.1:3001`); the analysis engine
  uses `PORT`.
- The React dev server is fixed to port `5173` and refuses to silently select a
  different port.

The Java configuration already defines the analysis-engine base URL for future
use, but no HTTP client or cross-service request is implemented yet. CORS is
limited to the configured frontend origin for `/api/**` and does not enable
credentials.

## Data flow and persistence

PostgreSQL is the planned primary database. Once persistence is introduced, it
is expected to store users, projects, scan records, findings, reports, and scan
configuration. The Java API should own persistence and schema migrations; the
analysis engine should return results and remain independent of database
details. No database driver, schema, or entities are included at this stage.

## Future asynchronous processing

Start with direct HTTP requests for the first scan workflow. If analysis duration
or throughput later requires background processing, introduce explicit scan
lifecycle states and a job-coordination strategy. Redis may then support
coordination or caching. Kafka, RabbitMQ, Redis, and other distributed
infrastructure are intentionally not part of this foundation.

## Decisions and trade-offs

- **Three independently runnable applications:** this separates browser UI,
  core product workflows, and language/tooling-heavy analysis without splitting
  the Java API into microservices.
- **Java API owns application state:** this keeps future authorization,
  persistence, and report contracts in one core service.
- **Analysis engine remains database-agnostic:** it can evolve its analysis
  implementation without taking ownership of product data.
- **HTTP before queues:** synchronous HTTP keeps the MVP simple; asynchronous
  coordination is deferred until scan workloads justify it.
- **PostgreSQL planned, not configured:** persistence is deferred until product
  entities and access patterns are understood.
