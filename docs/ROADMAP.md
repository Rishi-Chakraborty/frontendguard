# Roadmap

The project will be developed incrementally. Each phase should deliver a usable
foundation before the next layer is introduced.

## Phase 1: Basic working MVP

- Establish the React, TypeScript, Vite, Tailwind CSS, and Express application
  foundations.
- Build a simple user flow for submitting or selecting frontend code for
  analysis.
- Add a small, deterministic set of rule-based checks and return findings in a
  clear, structured response.
- Validate the end-to-end frontend-to-backend analysis flow.

## Phase 2: Modular analysis and reporting

- Separate analysis rules, orchestration, and transport concerns into clear
  modules.
- Improve detection using additional rules and TypeScript/AST-based inspection
  where it offers a clear benefit.
- Add PostgreSQL for appropriate persistent project and analysis data.
- Introduce structured reports with consistent severity, source locations, and
  explanations.

## Phase 3: Contextual AI assistance

- Add AI-powered contextual analysis behind explicit, well-defined interfaces.
- Provide intelligent fix suggestions that developers can review before
  applying.
- Evaluate output quality, safety, and consistency against representative
  frontend examples.
- Keep deterministic checks useful and available independently of AI services.

## Phase 4: Production readiness

- Add authentication and appropriate project and data access controls.
- Integrate with GitHub workflows for repository analysis and reporting.
- Establish automated unit, integration, and end-to-end testing.
- Add CI/CD, deployment, monitoring, and operational documentation.
- Review security, privacy, performance, and reliability before public release.

## Current scope

The repository is at the initialization stage. Only development scaffolding is
in scope now; analysis rules, database integration, AI, authentication, and
GitHub integration are future work.
