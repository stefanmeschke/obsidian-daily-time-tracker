## Context

There is no test runner yet.

## Goals / Non-Goals

**Goals:** real-Obsidian integration and end-to-end tests, unit tests for pure logic. **Non-Goals:** mobile testing, a mock of the Obsidian API.

## Decisions

- Vitest with `obsidian-integration-testing`, pinned to an exact version. `wdio-obsidian-service` was considered; Vitest was preferred.
- Cover every spec scenario with an automated test, mainly integration and end-to-end tests. Unit tests only for algorithms and business logic. Mostly unit tests would say little about behavior in the app.
- Two Vitest projects: `*.test.ts` for units and `*.integration.test.ts` for Obsidian. Unit-tested modules must not import `obsidian` at runtime.
- Set `fileParallelism: false` for integration tests and use the package's Vitest global setup for plugins.
- Callbacks passed to `evalInObsidian` must be self-contained; inputs and results must be JSON-serializable.
- End-to-end tests drive the UI with the package's input helpers.

## Risks / Trade-offs

- Headless Linux CI is not documented in the pages reviewed. Prove it with the smoke test first (likely Xvfb). If it cannot work, stop and report; do not switch tools or fall back to mocks without approval.

## Open Questions

- Test against `minAppVersion` (1.0.0) and the latest Obsidian. If 1.0.0 is not supported by the harness, ask before raising `minAppVersion`.
- How to cover mobile later.
