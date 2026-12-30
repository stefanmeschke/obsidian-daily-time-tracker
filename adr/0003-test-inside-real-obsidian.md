# ADR-0003: Test inside a real Obsidian with Vitest

- Status: accepted
- Date: 2026-12-30
- Supersedes: none

## Context

Tests are mandatory and should run against the real application.

## Decision

Use Vitest with `obsidian-integration-testing`.

## Alternatives considered

`wdio-obsidian-service`: brings its own runner. A mocked Obsidian API: fast, but does not prove behavior in the app.

## Consequences

Tests exercise the real app. Integration test files run one after another, and headless CI still has to be proven.
