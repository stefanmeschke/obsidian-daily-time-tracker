# ADR-0005: Prefer integration and end-to-end tests

- Status: accepted
- Date: 2026-12-30
- Supersedes: none

## Context

Tests are mandatory and manual testing is not wanted.

## Decision

Cover every spec scenario with an automated test, mainly integration and end-to-end tests. Write unit tests only for algorithms and specific business logic.

## Alternatives considered

Mostly unit tests: faster, but they say little about behavior in the app. Manual checks: not wanted.

## Consequences

Test runs are slower, and every spec change needs matching tests.
