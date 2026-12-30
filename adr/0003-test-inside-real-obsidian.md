# ADR-0003: Test inside a real Obsidian with Vitest

- Status: accepted
- Date: 2026-12-30
- Supersedes: none

## Context

Tests are mandatory. Integration and end-to-end tests matter most.

## Decision

Use Vitest with `obsidian-integration-testing`. Unit tests cover only algorithms and business logic.

## Alternatives considered

`wdio-obsidian-service`: brings its own runner. A mocked Obsidian API: fast, but does not prove behavior in the app.

## Consequences

Tests exercise the real app. Integration test files run one after another, and headless CI still has to be proven.
