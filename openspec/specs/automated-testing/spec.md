# automated-testing Specification

## Purpose

Verify plugin behavior automatically, primarily inside a real Obsidian.

## Requirements

### Requirement: Test command
`mise run test` SHALL run the unit and integration tests and SHALL exit non-zero if any test fails.

#### Scenario: Failing test
- **WHEN** one test fails
- **THEN** `mise run test` exits non-zero

### Requirement: Real Obsidian
Integration tests SHALL run the built plugin in an isolated Obsidian instance with a temporary vault, leaving the user's Obsidian configuration and vaults untouched.

#### Scenario: Smoke test
- **WHEN** the integration tests run
- **THEN** a test confirms the plugin is loaded and enabled

### Requirement: CI
The `Continuous integration` workflow SHALL run `mise run test` on every pull request and every push to `main`, without a physical display, and report the result as the `ci` check.

#### Scenario: Pull request
- **WHEN** a pull request is opened
- **THEN** the tests run and their result is reported on it as `ci`
