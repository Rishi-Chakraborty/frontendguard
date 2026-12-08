# Roadmap

Development is organized into four incremental phases. The repository is
currently establishing the foundations for Phase 1; planned capabilities
below are not claims about existing functionality.

## Phase 1 – Foundation and MVP

- Build the dashboard and basic project management interface.
- Establish the Spring Boot core API and Node.js analysis service.
- Support project submission to the API.
- Add an initial set of deterministic, rule-based frontend checks.
- Return and display basic scan results and findings.

## Phase 2 – Engineering improvements

- Add PostgreSQL persistence for users, projects, scans, findings, reports, and
  scan configuration as the data model becomes clear.
- Modularize the analysis engine and improve detection and reporting.
- Introduce Redis when scan-job coordination or caching requires it.
- Move longer-running scans to asynchronous processing with clear lifecycle
  states.

## Phase 3 – AI capabilities

- Add contextual AI-powered analysis.
- Improve bug explanations with project and source context.
- Offer intelligent fix suggestions for developer review.
- Expand detection while evaluating quality, safety, and consistency.

## Phase 4 – Production readiness

- Add authentication and authorization.
- Integrate with GitHub.
- Establish CI/CD, security controls, comprehensive testing, and deployment.
- Improve performance, monitoring, reliability, and scalability.
