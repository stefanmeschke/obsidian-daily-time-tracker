# ADR-0002: Lint with Oxlint

- Status: accepted
- Date: 2026-12-30
- Supersedes: none

## Context

ESLint is preconfigured by the sample template. The maintainer wants a more modern toolchain.

## Decision

Lint with Oxlint and load `eslint-plugin-obsidianmd` as a JS plugin.

## Alternatives considered

Keeping ESLint. Running ESLint next to Oxlint only for the type-aware Obsidian rules.

## Consequences

One faster linter. JS plugins are alpha, and Obsidian rules that need type information are not checked, so they may only surface in plugin review.
