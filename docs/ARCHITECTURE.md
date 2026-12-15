# Architecture

## Applications and responsibilities

### React frontend

`frontend/` contains the React, TypeScript, Vite, and Tailwind CSS application.
It owns scan initiation and finding presentation. It sends source only to the
Java API, validates returned scan response shapes, and keeps completed scan
history in application memory until a reload.

### Java core API

`backend/java-api/` is a single Spring Boot application using Java 21. It is
the intended owner of application business logic and, as functionality is
added, project management, scan orchestration and lifecycle, findings, reports,
and future authentication and authorization.

The Java API owns scan request validation, ID generation, synchronous scan
orchestration, normalized summaries, error handling, and local-development
CORS. It has no persistence or scan-history endpoint.

### Node.js analysis engine

`analysis-engine/` is an independently runnable Express and TypeScript service.
It parses JavaScript, JSX, TypeScript, and TSX with the TypeScript compiler API.
It performs deterministic static checks and never executes submitted source.

## Service communication contract

The intended initial request flow is:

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
`performance`. The frontend marks `functional` and `performance` as coming soon
and does not submit them because the engine currently has rules only for
quality, accessibility, and security. A request accepts 1–20 source files, up
to 1 MiB per file, and 5 MiB of source content total; paths must be unique and
relative. The complete JSON HTTP body is independently capped at 5 MiB.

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
- **Bounded synchronous analysis:** request bytes, AST traversal work, and
  finding output are bounded for local development. This does not replace
  authentication, rate limiting, or deployment-level resource controls.
- **PostgreSQL planned, not configured:** persistence is deferred until product
  entities and access patterns are understood.
