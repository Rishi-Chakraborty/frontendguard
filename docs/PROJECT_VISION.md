# Project Vision

## Purpose

FrontendGuard helps frontend teams find problems that can be hard to catch
through visual review alone: functional bugs, fragile patterns, accessibility
barriers, frontend security risks, and avoidable performance costs. Rapidly
assembled and AI-generated interfaces can look complete while their edge cases
and implementation quality still need attention.

The goal is to make frontend quality feedback understandable, actionable, and
available early in development.

## Target users

- Frontend developers who want practical feedback while building
- Small product teams that need repeatable quality checks
- Developers learning frontend engineering
- Teams adopting AI-generated code who want additional review of its behavior
  and quality

## Long-term capabilities

FrontendGuard is intended to:

- Detect functional defects, code smells, and common frontend anti-patterns
- Identify accessibility issues, security risks, and performance problems
- Explain findings with useful context, severity, and source locations
- Provide structured scan reports and actionable remediation guidance
- Combine transparent rule-based checks with syntax-aware TypeScript/AST
  analysis
- Offer AI-assisted contextual explanations and fix suggestions, subject to
  developer review
- Fit into local development and repository review workflows

## Product principles

- Prefer useful, explainable findings over opaque scores.
- Keep deterministic analysis valuable even when AI services are unavailable.
- Make suggested changes reviewable and never apply them without developer
  intent.
- Protect source code and project data through clear, explicit service
  boundaries.

The current implementation establishes the frontend, Java API, and independent
Node.js analysis-engine foundations. It does not yet analyze projects or
persist scans.
