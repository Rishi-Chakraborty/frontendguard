# Development Guidelines

## General conventions

- Prefer small, focused changes and straightforward implementations.
- Follow the conventions and formatting of the code being changed.
- Keep service-specific code in its owning application; introduce shared
  packages only when a real reuse need exists.
- Do not add infrastructure or dependencies ahead of a concrete requirement.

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

## Testing expectations

- Add focused tests for new behavior and regressions.
- Test API status codes and response contracts, including relevant boundary
  cases.
- Keep tests deterministic and avoid relying on fixed local ports.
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
- Document API contracts and environment configuration at the point contributors
  need them.
