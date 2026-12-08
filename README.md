# FrontendGuard

FrontendGuard is a platform for identifying frontend bugs, accessibility gaps,
security risks, performance issues, and code-quality problems. The repository
uses a polyglot architecture with a React web application, a Java core API, and
an independent Node.js analysis engine. Product analysis features are not
implemented yet.

## Architecture and technology

- **Frontend:** React, TypeScript, Vite, Tailwind CSS
- **Core API:** Java 21, Spring Boot 3.5.16, Maven
- **Analysis engine:** Node.js, TypeScript, Express
- **Planned persistence:** PostgreSQL
- **Future coordination/cache:** Redis, when asynchronous scan processing
  requires it

The React app will call the Java API. The Java API will own application
workflows and later call the analysis engine over HTTP. The analysis engine
will remain an independently runnable service. See
[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for the initial communication
contract and planned data flow.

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
Configure the Java API's frontend origin with `FRONTEND_ORIGIN` and its planned
analysis-engine base URL with `ANALYSIS_ENGINE_URL`.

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

The health endpoint test runs as part of Maven's test phase. The analysis
engine test uses Node's built-in test runner.

## Project documentation

- [Project vision](docs/PROJECT_VISION.md)
- [Roadmap](docs/ROADMAP.md)
- [Architecture](docs/ARCHITECTURE.md)
- [Development guidelines](docs/DEVELOPMENT_GUIDELINES.md)
