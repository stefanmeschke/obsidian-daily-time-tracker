# automated-testing Specification

## Purpose

Verify plugin behavior automatically, primarily inside a real Obsidian.

## Requirements

### Requirement: Test command
`npm test` SHALL run the unit and integration tests and SHALL exit non-zero if any test fails.

#### Scenario: Failing test
- **WHEN** one test fails
- **THEN** `npm test` exits non-zero

### Requirement: Real Obsidian
Integration tests SHALL run the built plugin in an isolated Obsidian instance with a temporary vault, leaving the user's Obsidian configuration and vaults untouched.

#### Scenario: Smoke test
- **WHEN** the integration tests run
- **THEN** a test confirms the plugin is loaded and enabled

### Requirement: CI
CI SHALL run `npm test` on every pull request and every push to `main`, without a physical display.

#### Scenario: Pull request
- **WHEN** a pull request is opened
- **THEN** the tests run and their result is reported on it
