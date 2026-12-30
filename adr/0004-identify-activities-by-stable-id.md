# ADR-0004: Identify activities by a stable id

- Status: accepted
- Date: 2026-12-30
- Supersedes: none

## Context

Users can rename activities, and later changes will book time on them.

## Decision

Store each activity as `{ id, name }` in plugin data.

## Alternatives considered

Plain name strings: simpler, but a rename loses the link to earlier bookings.

## Consequences

Later features can follow a rename. How daily note properties refer to an activity is still open.
