## Context

There is no test runner yet.

## Goals / Non-Goals

**Goals:** real-Obsidian integration and end-to-end tests, unit tests for pure logic. **Non-Goals:** mobile testing, a mock of the Obsidian API.

## Decisions

- Vitest with `obsidian-integration-testing`, pinned to an exact version. `wdio-obsidian-service` was considered; Vitest was preferred.
- Cover every spec scenario about plugin behavior with an automated test (tooling and CI scenarios are verified by the build and CI), mainly integration and end-to-end tests. Unit tests only for algorithms and business logic. Mostly unit tests would say little about behavior in the app.
- Two kinds of Vitest projects: `*.test.ts` for units and `*.integration.test.ts` for Obsidian. Unit-tested modules must not import `obsidian` at runtime.
- Set `fileParallelism: false` for integration tests and use the package's Vitest global setup for plugins.
- The package only installs from `dist/build`, so a wrapper around its global setup stages the root build there. Releases still ship from the root.
- Run integration tests against `minAppVersion` only, raised to 1.16.2, the latest version at the time. Testing 1.0.0 as well was rejected.
- Pin Obsidian in `mise.toml`, so CI installs and caches it like the other tools. The package finds only `/Applications` on macOS, so it downloads the same version there.
- In CI, run under Xvfb and lift Ubuntu's AppArmor restriction on user namespaces, which keeps Electron's sandbox on. Disabling the sandbox was rejected.
- Callbacks passed to `evalInObsidian` must be self-contained; inputs and results must be JSON-serializable.
- End-to-end tests drive the UI with the package's input helpers.

## Risks / Trade-offs

- Headless Linux CI is not documented in the pages reviewed. Prove it with the smoke test first (likely Xvfb). If it cannot work, stop and report; do not switch tools or fall back to mocks without approval.

## Open Questions

- Resolved: `minAppVersion` is raised to 1.16.2, and only that version is tested.
- How to cover mobile later.
