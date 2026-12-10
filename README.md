# FrontendGuard

FrontendGuard analyzes submitted JavaScript and TypeScript source for selected
frontend quality issues. The React app sends scans to the Java API, which
validates and forwards them to an independent Node.js AST analysis engine.
Submitted source is parsed, never executed. Scan history is kept in browser
memory only and is lost on reload.

## Architecture and technology

- **Frontend:** React, TypeScript, Vite, Tailwind CSS
- **Core API:** Java 21, Spring Boot 3.5.16, Maven
- **Analysis engine:** Node.js, TypeScript, Express
- **Planned persistence:** PostgreSQL
- **Future coordination/cache:** Redis, when asynchronous scan processing
  requires it

The React app calls only the Java API. The Java API is the central backend and
calls the analysis engine over synchronous HTTP. PostgreSQL and Redis are
deferred. See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for the contract and
data flow.

## Prerequisites

- Node.js 20.19+ (or 22.12+) and npm
- JDK 21
- Windows PowerShell, macOS, or Linux

The Maven Wrapper is included; a global Maven installation is not required.

## Installation

From the repository root:

```sh
npm install
```

Maven downloads Java dependencies on the first Java build or run.

## Start the applications

Run each service in its own terminal.

Frontend:

```sh
npm run dev:frontend
```

Analysis engine:

```sh
npm run dev:analysis
```

Java API, from the repository root in Windows PowerShell:

```powershell
Push-Location backend\java-api
.\mvnw.cmd spring-boot:run
Pop-Location
```

On macOS or Linux, use `./mvnw spring-boot:run` from `backend/java-api`.

Default local URLs:

- Frontend: <http://localhost:5173>
- Java API health: <http://localhost:8080/api/health>
- Spring Boot Actuator health: <http://localhost:8080/actuator/health>
- Analysis engine health: <http://127.0.0.1:3001/health>

The Vite server uses strict port `5173` and reports a startup error if it is
already occupied. Configure service ports with `JAVA_API_PORT` and `PORT`.
Configure the frontend API base URL with `VITE_API_BASE_URL` (see
`frontend/.env.example`). Configure the Java API's frontend origin with
`FRONTEND_ORIGIN` and its analysis-engine base URL with `ANALYSIS_ENGINE_URL`.
The analysis engine uses `PORT`, `HOST` (defaults to the localhost-only
`127.0.0.1`), `MAX_FINDINGS` (defaults to 1000, hard maximum 10000), and
`MAX_ANALYSIS_WORK` (defaults to 1000000, hard maximum 5000000).

For a Java API running on a separate host, bind the analysis engine to a
private interface address with `HOST` and point `ANALYSIS_ENGINE_URL` at that
address. Only allow the Java host to reach the engine port in the host or
network firewall; do not expose the engine publicly. Binding to `0.0.0.0`
listens on every interface and is not the development default.

## Scan API

The Java endpoint accepts source text and selected categories:

```http
POST /api/scans
Content-Type: application/json
```

```json
{
  "files": [
    {
      "path": "src/App.tsx",
      "content": "export function App() { return <img src=\"/logo.svg\" />; }"
    }
  ],
  "categories": ["accessibility", "security", "quality"]
}
```

The response contains a generated `scanId`, completed status, issue and
severity totals, and findings with rule, severity, category, source location,
description, and suggested fix. An example finding:

```json
{
  "ruleId": "img-alt",
  "title": "Image is missing alternative text",
  "severity": "medium",
  "category": "accessibility",
  "filePath": "src/App.tsx",
  "line": 1,
  "suggestedFix": "Add descriptive alt text, or use alt=\"\" when the image is purely decorative."
}
```

Requests must contain 1–20 unique, relative JavaScript/TypeScript source paths,
at least one supported category, non-empty files no larger than 1 MiB each,
and no more than 5 MiB of source content combined. The Java API also rejects
HTTP request bodies over 5 MiB before JSON binding, including chunked requests.
Current deterministic rules report `console.log`,
`debugger`, and unsafe `eval()` calls; images missing `alt`; new-tab links
missing `noopener`/`noreferrer`; and JSX `dangerouslySetInnerHTML`. Functional
and performance categories are marked as coming soon in the frontend and are
not selectable because they do not yet have detection rules.

The engine retains the first findings in submitted-file order and AST preorder.
`MAX_ANALYSIS_WORK` counts lexical tokens and AST nodes. If `MAX_FINDINGS` or
`MAX_ANALYSIS_WORK` is reached, it returns
`analysisStatus: "truncated"` and a `truncationReason` of `finding_limit` or
`work_budget`; it never labels partial results complete. TypeScript parsing
itself is synchronous and not interruptible, but source/request-size limits
bound the input and AST traversal budget bounds subsequent analysis work.

The servlet filter buffers at most 5 MiB plus one byte while checking requests;
accepted request bodies are replayed to Spring for JSON binding. The filter
handles both declared `Content-Length` and unknown-length/chunked bodies.
Servlet containers and reverse proxies may impose their own limits or reject
requests before the filter runs; configure those limits consistently if they
are used, since their error responses may be container-specific.

## Build and test

From the repository root:

```sh
npm run build:frontend
npm run build:analysis
npm run test:analysis
```

Build and test the Java API from `backend/java-api`:

```powershell
.\mvnw.cmd verify
```

The Java health and scan API tests run as part of Maven's test phase. The
analysis engine tests use Node's built-in test runner.

## Project documentation

- [Project vision](docs/PROJECT_VISION.md)
- [Roadmap](docs/ROADMAP.md)
- [Architecture](docs/ARCHITECTURE.md)
- [Development guidelines](docs/DEVELOPMENT_GUIDELINES.md)
