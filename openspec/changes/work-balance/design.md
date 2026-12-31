# Design

## Context

Builds on the entry model, daily note access and re-render events of the `book-time` change.

## Goals / Non-Goals

**Goals:** cheap enough to compute on every relevant change, without a cache.

**Non-Goals:** an index of all entries, exact payroll figures.

## Decisions

### Compute on demand

Read the frontmatter of at most 35 notes from `metadataCache` when the open panel renders. A stored balance would need invalidation on edits and sync for no measurable gain.

### Re-render

Extend the `book-time` events from the selected day's note to every note in the period.

### Calculation

A pure module `balance.ts` takes the days, targets and today's date, unit tested. Sum in minutes and round only for display.

### Day off

`day-off: true` in the note's frontmatter, so it syncs with the day. A list in plugin data was rejected: it splits a day's facts across two places.

## Risks / Trade-offs

- An unmarked holiday counts as missing time → drops out after 5 weeks.
- A target change rewrites past weeks → accepted for a personal indicator.
- A long absence without marks shows a large deficit → mark the days.
