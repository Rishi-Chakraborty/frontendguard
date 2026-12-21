# Architecture

## Applications and responsibilities

### React frontend

`frontend/` contains the React, TypeScript, Vite, and Tailwind CSS application.
It owns scan initiation and finding presentation. It sends source only to the
Java API, validates returned scan response shapes, and keeps completed scan
history in application memory until a reload.

### Java core API

`backend/java-api/` is a single Spring Boot application using Java 21. It owns
the current public scan endpoint, scan validation/orchestration, and
Java-to-analysis-engine communication. It is the intended owner of future
application persistence, project management, reports, and authentication and
authorization.

The Java API owns scan request validation, ID generation, synchronous scan
orchestration, normalized summaries, error handling, and local-development
CORS. It has no persistence or scan-history endpoint.

### Node.js analysis engine

`analysis-engine/` is an independently runnable Express and TypeScript service.
It parses supported JavaScript and TypeScript extensions with the TypeScript
Compiler API and performs deterministic AST checks. It never executes
submitted source. JSX parsing is enabled for `.jsx` and `.tsx`; extension
specific parser setup does not enable JSX in `.js` or `.ts`.

The engine currently implements twelve rules across code-quality,
accessibility, security, and functional categories. The frontend currently
enables quality, accessibility, and security; functional rules can be selected
through the API but the dashboard control remains disabled. Performance is an
accepted category value but currently has no implemented detection rule.
Consult the product blueprint for the complete rule inventory, severities, and
known limitations.

## Service communication contract

The current scan request flow is:

1. The React app submits selected source files and categories to the Java API.
2. The Java API validates the request and forwards JSON to the analysis engine.
3. The engine parses source and returns a summary and structured findings.
4. The Java API creates a scan ID, normalizes totals, and returns a completed
   scan response.
5. The React app renders the returned findings and keeps the scan in session
   memory.

The flow is synchronous HTTP. A timeout is returned as `504`; engine connection,
HTTP, or response failures are returned as `502`. No submitted code is executed.
The Java API enforces a 5 MiB HTTP-body limit in a servlet filter before JSON
binding. It rejects oversized `Content-Length` immediately and reads
unknown-length/chunked bodies only up to the limit plus one byte. Accepted
bodies are bounded and replayed for normal JSON binding.

### API conventions

- Java API health: `GET /api/health`
- Java scan endpoint: `POST /api/scans`
- Analysis engine health: `GET /health`
- Analysis engine scan endpoint: `POST /analyze` (internal; not called by the
  browser)
- JSON request and response bodies, standard HTTP status codes, explicit input
  validation, and consistent error response shapes
- Local Java API port `8080`; analysis engine port `3001`; frontend port `5173`
- Java API settings use `JAVA_API_PORT`, `FRONTEND_ORIGIN`, and
  `ANALYSIS_ENGINE_URL` (default `http://127.0.0.1:3001`); the analysis engine
  uses `PORT`, `HOST` (default `127.0.0.1`), `MAX_FINDINGS` (default 1000,
  hard maximum 10000), and `MAX_ANALYSIS_WORK` (default 1000000, hard maximum
  5000000).
- For separately hosted Java and analysis services, set `HOST` to a private
  interface address and `ANALYSIS_ENGINE_URL` to that address. Restrict the
  engine port to the Java host using network controls; do not expose it
  publicly. `0.0.0.0` is an explicit all-interface bind, not a safe default.
- The React dev server is fixed to port `5173` and refuses to silently select a
  different port.

The Java analysis-engine base URL is configurable through
`ANALYSIS_ENGINE_URL`. Connect/read timeouts are bounded. CORS is limited to the
configured frontend origin for `/api/**` and does not enable credentials.

### Request shape

```json
{
  "files": [
    { "path": "src/App.tsx", "content": "const App = () => <img src='logo.svg' />;" }
  ],
  "categories": ["quality", "accessibility", "security"]
}
```

The API accepts `functional`, `quality`, `accessibility`, `security`, and
`performance`. The analysis engine currently implements rules for quality,
accessibility, security, and functional; it has no performance rule. The
frontend currently enables only quality, accessibility, and security. Thus
functional rules are available to API callers but not selectable in the
dashboard, while performance has no current detection. A request accepts 1–20
source files, up to 1 MiB per file, and 5 MiB of source content total; paths
must be unique and relative. The complete JSON HTTP body is independently
capped at 5 MiB.

Analysis budgets lexical tokens and AST nodes up to `MAX_ANALYSIS_WORK` and
returns up to `MAX_FINDINGS`. Findings are retained deterministically in submitted-file
order, then AST preorder within each file. If either limit prevents complete
analysis, the engine marks the response truncated and identifies the limit
that stopped it. The parser itself is synchronous and cannot be interrupted;
the source-size limits bound its input, while the node budget bounds traversal.

### Response shape

```json
{
  "scanId": "generated-uuid",
  "status": "completed",
  "analysisStatus": "complete",
  "truncationReason": null,
  "summary": {
    "totalFiles": 1,
    "filesAnalyzed": 1,
    "totalIssues": 1,
    "severityCounts": { "critical": 0, "high": 0, "medium": 1, "low": 0 }
  },
  "findings": [
    {
      "id": "finding-uuid",
      "ruleId": "img-alt",
      "title": "Image is missing alternative text",
      "description": "An image without an alt attribute may not have an accessible text alternative.",
      "severity": "medium",
      "category": "accessibility",
      "filePath": "src/App.tsx",
      "line": 1,
      "suggestedFix": "Add descriptive alt text, or use alt=\"\" when the image is purely decorative."
    }
  ]
}
```

When limits stop analysis, `analysisStatus` is `truncated`,
`truncationReason` is `finding_limit` or `work_budget`, and
`summary.filesAnalyzed` reports how many files had begun source processing. The
frontend labels partial results and explains that additional findings may
exist.

Validation errors return HTTP 400 with `{"error":{"code":"INVALID_SCAN_REQUEST","message":"..."}}`.
Analysis-engine failures return a stable error body and HTTP 502 or 504. The
frontend rejects malformed success responses and renders API errors rather than
showing success-shaped placeholders.

The request-size filter bounds its own buffering to 5 MiB plus one byte and
supports requests with and without `Content-Length`. A servlet container or
reverse proxy can reject/buffer traffic before the filter; configure its
request-size and buffering limits consistently. Such earlier rejections may
use container-specific error bodies instead of the API's structured 413.

## Planned AI assistance boundary (not implemented)

AI assistance is an approved product direction, but no provider integration,
AI endpoint, AI response schema, or AI-generated result exists in the current
repository.

When introduced, optional AI assistance must be orchestrated through a
separate Java-owned integration boundary. The React frontend must continue to
call Java only. The Node.js analysis engine remains deterministic and must not
call an AI provider. AI must not be required for a scan: provider failure,
disabled assistance, or declined consent must leave deterministic findings
and scan status available.

The initial capability should explain deterministic findings in context, with
remediation suggestions for developer review. The Java API must validate AI
responses against explicit schemas; AI guidance must be clearly labelled and
kept distinct from deterministic findings. No source modification or automatic
fix application is allowed.

Provider selection, API contracts, context minimization, consent UX, retention,
and logging behavior remain design decisions. Before sending source context to
any provider, define consent and usage controls, document data handling, and
ensure source content and credentials are not exposed through logs. Preserve
existing deterministic scan contracts unless an intentional, documented,
coordinated API change is required.

## Data flow and persistence

PostgreSQL is planned for Phase 4. Once persistence is introduced, it may store
users, projects, scan records, findings, reports, and scan configuration. The
Java API should own persistence and schema migrations; the analysis engine
should return results and remain independent of database details. No database
driver, schema, or entities are included at this stage. Current scan history is
held in frontend memory and is lost on reload; there is no persistence.

## Future asynchronous processing

Start with direct HTTP requests for the first scan workflow. If analysis duration
or throughput later requires background processing, introduce explicit scan
lifecycle states and a job-coordination strategy. Redis may then support
coordination or caching. Kafka, RabbitMQ, Redis, and other distributed
infrastructure are intentionally not part of this foundation.

## Phase 3 release and deployment milestone

The public v1.0 production configuration and deployment work is a dedicated
milestone after Phase 3 and before Phase 4. It must deploy the frontend, Java
API, and analysis engine without exposing the analysis engine as a public
service. Secure Java-to-engine communication, production CORS and environment
configuration, secrets management, health checks, error handling, rate limits,
and resource protection must be verified before release.

The release review must also address safe logging, submitted-source privacy,
retention/deletion, and AI consent and usage controls if AI is included. Verify
an end-to-end scan against the public deployment and disclose that scan history
is in-memory until persistence is implemented. No deployment or public
end-to-end verification is currently implemented.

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
- **Bounded synchronous analysis:** request bytes, AST traversal work, and
  finding output are bounded for local development. This does not replace
  authentication, production rate limiting, or deployment-level resource
  controls.
- **PostgreSQL planned, not configured:** persistence is deferred until product
  entities and access patterns are understood.
