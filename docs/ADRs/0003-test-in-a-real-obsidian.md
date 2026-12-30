# 0003. Test in a real Obsidian with Vitest

- Status: accepted
- Date: 2026-12-30
- Supersedes: none

## Context

Tests are mandatory and manual testing is not wanted.

## Decision

Vitest with `obsidian-integration-testing`, pinned to an exact version. Every spec scenario about plugin behavior has an automated test, mainly in a real Obsidian, against `minAppVersion` and the latest version. Unit tests cover algorithms and business logic only. Tooling and CI scenarios are verified by the build and CI.

## Alternatives considered

- `wdio-obsidian-service`: Vitest was preferred.
- Mostly unit tests with a mocked Obsidian API: says little about behavior in the app.
- Automated tests for tooling scenarios: slow, and the CI scenario cannot be tested from inside the suite.

## Consequences

- Tests download Obsidian and need a display; CI uses Xvfb and allows unprivileged user namespaces for Electron's sandbox.
- The harness installs from `dist/build`, so the tests stage the root build there.
- Mobile is not tested.
