# FrontendGuard

FrontendGuard is an AI-powered platform for finding bugs, accessibility gaps,
security risks, performance issues, and code-quality problems in frontend
projects.

This repository contains the initial development scaffold. It does not yet
include product analysis features.

## Stack

- Frontend: React, TypeScript, Vite, and Tailwind CSS
- Backend: Node.js, TypeScript, and Express
- Future analysis engine: rule-based checks and AST analysis, with AI-assisted
  analysis planned for a later phase
- Future persistence: PostgreSQL

## Getting started

Requires Node.js 20.19+ (or 22.12+) and npm.

```sh
npm install
```

Start the frontend and backend in separate terminals:

```sh
npm run dev:frontend
npm run dev:backend
```

The Vite development server prints its local URL when it starts. The backend
listens on port `3000` by default (override with `PORT`) and exposes a basic
`GET /health` endpoint.

Build both workspaces with:

```sh
npm run build
```

See [docs/PROJECT_VISION.md](docs/PROJECT_VISION.md) for the product direction,
[docs/ROADMAP.md](docs/ROADMAP.md) for planned phases, and
[docs/DEVELOPMENT_GUIDELINES.md](docs/DEVELOPMENT_GUIDELINES.md) for
contribution conventions.
