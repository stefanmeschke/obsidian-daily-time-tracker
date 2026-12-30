# 0004. Activities have stable ids

- Status: accepted
- Date: 2026-12-30
- Supersedes: none

## Context

Later changes book time on activities, and users can rename them.

## Decision

Plugin data stores activities as `{ id, name }`. The id is a random UUID that survives renames.

## Alternatives considered

- Plain strings: simpler, but ties bookings to the name.

## Consequences

- Whether bookings in daily notes reference the id or the name is still open.
