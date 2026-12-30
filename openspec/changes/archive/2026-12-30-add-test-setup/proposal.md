## Why

Tests are mandatory for this plugin and manual testing is not wanted. Integration and end-to-end tests against a real Obsidian come first; unit tests cover algorithms and business logic only.

## What Changes

- Add Vitest with `obsidian-integration-testing` to test inside a real Obsidian.
- Add a smoke test and run all tests in CI.
- Require an automated test for every spec scenario about plugin behavior. Tooling and CI scenarios are verified by the build and CI.

Depends on `modernize-toolchain`.

## Capabilities

### New Capabilities

- `automated-testing`: run the plugin's tests locally and in CI.

### Modified Capabilities

None.

## Impact

`package.json`, `package-lock.json`, the Vitest configuration, `tests/`, `.github/workflows/`, `AGENTS.md`, `CONTRIBUTING.md`, `openspec/config.yaml`. Development dependencies only.
