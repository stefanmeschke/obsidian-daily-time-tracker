# 0003. Test in a real Obsidian with Vitest

- Status: accepted
- Date: 2026-12-30
- Supersedes: none

## Context

Tests are mandatory and manual testing is not wanted.

## Decision

Vitest with `obsidian-integration-testing`, pinned to an exact version. Every spec scenario about plugin behavior has an automated test, mainly in a real Obsidian, against `minAppVersion` only, raised to 1.16.2. `mise.toml` pins that version and installs it on Linux. Unit tests cover algorithms and business logic only. Tooling and CI scenarios are verified by the build and CI.

## Alternatives considered

- `wdio-obsidian-service`: Vitest was preferred.
- Also testing against `minAppVersion` 1.0.0, the sample template's value: a second download for versions we do not need to support.
- Always testing the latest Obsidian: CI would change without a commit, and `minAppVersion` would go untested.
- The package's own download on Linux: a second tool manager, uncached.
- Mostly unit tests with a mocked Obsidian API: says little about behavior in the app.
- Automated tests for tooling scenarios: slow, and the CI scenario cannot be tested from inside the suite.

## Consequences

- Tests need Obsidian and a display; CI uses Xvfb and allows unprivileged user namespaces for Electron's sandbox.
- The harness installs from `dist/build`, so the tests stage the root build there.
- Users on Obsidian older than `minAppVersion` cannot install the plugin.
- New Obsidian releases are not tested until the pin and `minAppVersion` are raised.
- On macOS the package downloads Obsidian itself.
- Mobile is not tested.
