# Development Guidelines

## General conventions

- Prefer small, focused changes and straightforward implementations.
- Follow the conventions and formatting of the code being changed.
- Keep service-specific code in its owning application; introduce shared
  packages only when a real reuse need exists.
- Do not add infrastructure or dependencies ahead of a concrete requirement.
- Keep deterministic analysis reproducible and independent of optional AI
  assistance.
- Do not claim an analysis category is supported unless there is implemented,
  tested detection.

## Java and Spring Boot

- Use Java 21 and keep the Maven compiler release aligned with the project
  requirement.
- Use standard Java naming: `UpperCamelCase` for types and `lowerCamelCase`
  for methods and fields.
- Keep HTTP concerns in controllers, application logic in services, and
  persistence behind repositories when those layers are introduced.
- Use constructor injection and immutable DTOs where practical.
- Validate external request data at API boundaries and return consistent,
  documented error responses.
- Keep Spring configuration explicit and environment-driven; never commit
  secrets.

## TypeScript and React

- Keep TypeScript strict mode enabled; prefer precise types and safe narrowing
  over `any` and unsafe casts.
- Use `PascalCase` for React components and types and `camelCase` for values
  and functions.
- Keep React components focused, use semantic HTML, and separate API access
  from presentation as the frontend grows.
- Keep analysis-engine modules independent of the React application and Java
  implementation details.
- Never execute submitted source in the static analyzer.
- Keep AST rule execution deterministic; do not make provider calls from the
  Node.js analysis engine.

## API conventions

- Use JSON for request and response bodies.
- Use `/api` as the Java API base path; future versioned business endpoints
  should use `/api/v1`.
- Preserve `/api/health` for the Java API and `/health` for the analysis
  engine.
- Use standard HTTP methods and status codes, validate inputs, and keep error
  response shapes consistent.
- Configure service addresses and ports through environment variables; do not
  hard-code deployment-specific values.

## AI integration and source privacy

AI assistance is planned as an optional layer owned by the Java API, separate
from the deterministic analysis engine. It must not be required for a scan or
change deterministic findings.

- Establish explicit user consent and describe what source context, findings,
  or metadata may be sent to a provider before enabling provider requests.
- Minimize provider context to what the requested explanation or guidance
  needs; do not send unrelated files or secrets.
- Never log submitted source, credentials, provider keys, or sensitive provider
  payloads. Keep operational logs useful without copying source contents.
- Validate provider responses against explicit schemas and reject malformed
  output rather than converting it into success-shaped guidance.
- Label AI explanations and remediation suggestions as AI-generated and keep
  them separate from deterministic findings.
- Preserve deterministic scan results when assistance is disabled, declined,
  times out, or the provider is unavailable.
- Require developer review; do not apply generated changes automatically.
- Test representative outputs, malformed responses, uncertainty, timeouts,
  provider failures, and privacy/consent behavior before claiming support.
- Document provider retention and deletion behavior before sending source
  context. Do not select or assume a provider before an approved design.

## Testing expectations

- Add focused tests for new behavior and regressions.
- Test API status codes and response contracts, including relevant boundary
  cases.
- Keep tests deterministic and avoid relying on fixed local ports.
- For any future AI integration, test schema validation, separation from
  deterministic findings, provider-unavailable fallback, and source-handling
  boundaries without depending on live external services.
- Run the relevant workspace build and test commands before review. For
  cross-service changes, validate each affected service.

## Git workflow

- Branch from the intended integration branch and use focused feature branches.
- Do not commit directly to shared branches.
- Use concise imperative commit subjects, for example
  `Add analysis health endpoint`.
- Keep changes reviewable and describe behavior, configuration, and validation
  in the pull request.
- Never commit credentials, local environment files, dependencies, or build
  output.

## Documentation

- Update setup instructions when commands, prerequisites, ports, or service
  boundaries change.
- Distinguish implemented behavior from future plans.
- Keep the product blueprint authoritative; synchronize the vision, roadmap,
  architecture, guidelines, and README when approved product direction changes.
- Document API contracts and environment configuration at the point contributors
  need them.
