# ADR-0001: Build the plugin with Vite

- Status: accepted
- Date: 2026-12-30
- Supersedes: none

## Context

The plugin is built with esbuild from the sample template. Vitest is the chosen test runner and is built on Vite.

## Decision

Build with Vite in library mode, producing CommonJS `main.js` at the repository root.

## Alternatives considered

Keeping esbuild: works today, but means a second tool configuration next to Vitest.

## Consequences

Build and test can share configuration. Vite does not type check, so `tsc` stays. The output directory must never be emptied.
