# FrontendGuard

FrontendGuard is a hybrid frontend quality and safety platform in development.
Today it performs deterministic static analysis of submitted JavaScript and
TypeScript source. The React app sends scans only to the Java API, which
validates and forwards them to an independent Node.js AST analysis engine.
Submitted source is parsed, never executed. Optional AI-assisted explanations
and remediation guidance are planned as a separate Java-owned layer; no AI
integration exists today. Completed scan history is held in browser memory and
is lost on reload.

## Architecture and technology

- **Frontend:** React, TypeScript, Vite, Tailwind CSS
- **Core API:** Java 21, Spring Boot 3.5.16, Maven
- **Analysis engine:** Node.js, TypeScript, Express
- **Planned AI assistance:** Optional Java API integration; not implemented
- **Planned persistence:** PostgreSQL
- **Conditional infrastructure:** Redis, queues, Docker, and Kubernetes only
  if a concrete requirement justifies them

The React app calls only the Java API. The Java API is the central backend and
calls the deterministic analysis engine over synchronous HTTP. AI, PostgreSQL,
deployment, authentication, and project persistence are not implemented.
Redis and other infrastructure are conditional, not current requirements. See
[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for the current contract and the
planned AI boundary.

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
The Java API accepts `.js`, `.jsx`, `.mjs`, `.cjs`, `.ts`, `.tsx`, `.mts`, and
`.cts`; the current upload UI exposes `.js`, `.jsx`, `.ts`, and `.tsx`.
JSX parsing is enabled only for `.jsx` and `.tsx`; JSX in `.js` or `.ts` is not
enabled by the current parser setup.

The deterministic engine currently implements these 12 rules:

- **Code quality:** `no-console-log`, `no-debugger`, `no-empty-catch`
- **Security:** `no-eval`, `target-blank-rel`,
  `react-dangerously-set-inner-html`
- **Accessibility:** `img-alt`
- **Functional:** `react-list-key`, `react-event-handler-shape`,
  `react-state-mutation`, `react-effect-deps`, `react-hooks-location`

The frontend currently enables code quality, accessibility, and security.
Functional rules are implemented and available to API callers, but their
dashboard category control remains disabled. Performance is accepted by the
API but has no implemented detection and remains unsupported. Findings are
syntax/AST-oriented and have documented false-positive and false-negative
limitations; see the [product blueprint](docs/FRONTENDGUARD_PRODUCT_BLUEPRINT.md).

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

- [Product blueprint and current implementation inventory](docs/FRONTENDGUARD_PRODUCT_BLUEPRINT.md)
- [Project vision](docs/PROJECT_VISION.md)
- [Roadmap](docs/ROADMAP.md)
- [Architecture](docs/ARCHITECTURE.md)
- [Development guidelines](docs/DEVELOPMENT_GUIDELINES.md)
