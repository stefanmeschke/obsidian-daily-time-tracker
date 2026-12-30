# 0001. Build with Vite

- Status: accepted
- Date: 2026-12-30
- Supersedes: none

## Context

The sample template builds with esbuild. The chosen test runner, Vitest, is built on Vite.

## Decision

We build with Vite in library mode: CommonJS, written to the repository root with `emptyOutDir: false`. `tsc` type checks.

## Alternatives considered

- Keep esbuild: a second tool configuration next to Vitest.

## Consequences

- Vite warns on every build that `outDir` is the project root. Enabling `emptyOutDir` would delete the repository.
- Vite does not type check, so `npm run build` runs `tsc` first.
