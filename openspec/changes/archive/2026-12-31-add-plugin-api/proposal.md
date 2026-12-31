# Proposal

## Why

The user wants to draw their own diagrams of tracked time, for example Mermaid charts through Dataview in daily and weekly notes, without parsing frontmatter and resolving activity ids by hand.

## What Changes

- A public API to read activities, days with entries and targets, the running entry and the balance.
- API actions to start, stop and mark a day off.
- API documentation with Mermaid examples for a daily and a weekly note.

Out of scope: creating, editing or deleting entries through the API, diagrams built by the plugin, API events.

Builds on `book-time` and `work-balance`, which must be implemented first.

## Capabilities

### New Capabilities

- `plugin-api`: the API other scripts and plugins use, and its documentation.

### Modified Capabilities

None.

## Impact

New `src/api.ts`, `docs/api.md`, a README link. The API becomes a compatibility commitment. No new dependencies; Dataview is only needed for the examples.
