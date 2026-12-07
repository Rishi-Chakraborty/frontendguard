# Development Guidelines

## Coding conventions

- Use clear, descriptive names and keep modules focused on one responsibility.
- Prefer straightforward, readable implementations over premature abstraction.
- Match the formatting and established patterns of the surrounding code.
- Avoid adding dependencies unless they solve a concrete project need.

## TypeScript

- Keep strict type checking enabled in both workspaces.
- Prefer explicit domain types and safe narrowing over `any` and unsafe casts.
- Validate untrusted input at application boundaries; TypeScript types do not
  validate runtime data.
- Keep frontend and backend types close to their ownership until sharing them
  has a clear benefit.

## Git workflow

- Create a focused feature branch from the current integration branch for each
  change; do not commit directly to a shared branch.
- Use concise, imperative commit messages that describe the change.
- Keep pull requests small enough to review, and explain behavior changes and
  relevant validation.
- Do not commit credentials, local environment files, build output, or
  dependencies.

## Folder organization

- `frontend/` contains the browser application and its Vite configuration.
- `backend/` contains the Express application and server-side code.
- `docs/` contains product direction, planning, and contributor guidance.
- `.github/workflows/` is reserved for future repository automation.
- Keep concerns in their owning workspace; introduce shared packages only when
  repeated needs justify them.

## Testing expectations

- Add focused tests for new behavior and for bugs being fixed.
- Cover important success cases, edge cases, and invalid input at boundaries.
- Run the relevant workspace checks before requesting review; run the full
  build when changes cross workspace boundaries.
- The initial scaffold does not add a test framework. Select one when the first
  behavior that needs automated tests is introduced.

## Documentation

- Update the relevant documentation when setup, behavior, or contributor
  workflows change.
- Document commands and configuration where contributors need them.
- Keep roadmap items directional; do not document future capabilities as if
  they already exist.
