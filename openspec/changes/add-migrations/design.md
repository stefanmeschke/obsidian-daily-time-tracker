# Design

## Context

`add-activity-targets` stops reading `day-off`. The settings tab uses the declarative settings API (ADR 0005).

## Goals / Non-Goals

**Goals:** a general mechanism that later migrations can reuse.

**Non-Goals:** running migrations automatically, undo.

## Decisions

- A migration has a stable id, a description, a step that computes the changes and a step that writes them. The dry run is the first step alone, so both see the same changes.
- Applied ids are stored in the plugin data, so they travel with the vault if plugin data is synced.
- A migration counts as applied only if all its changes succeed. Migrations must therefore be safe to run again on partly migrated data.

## Risks / Trade-offs

- A note synced late from another device can bring `day-off` back after the migration. The plugin ignores it.
- There is no undo. The user needs a backup, and the dialog says so.
