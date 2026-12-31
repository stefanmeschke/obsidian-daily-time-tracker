# 0012. Compute the work balance from the notes

- Status: accepted
- Date: 2026-12-31
- Supersedes: none

## Context

The panel shows the week total and a balance over the current and the 4 previous weeks. The inputs are the entries and the days off in up to 35 daily notes, and the weekly target.

## Decision

Nothing is stored. When the panel draws, the tracker reads the frontmatter of the 35 notes from Obsidian's metadata cache and `balance.ts` computes the figures. A day off is `day-off: true` in the daily note of that day, so it syncs with the day's entries. The panel redraws when any of these notes changes, is created, renamed or deleted, or when the target changes. The target applies to all days, past ones included.

## Alternatives considered

- Storing the balance: needs invalidation on edits and sync, for no measurable gain.
- Keeping the days off in the plugin data: splits the facts of one day across two places.
- A target history: out of scope for a personal indicator.

## Consequences

- Each redraw reads 35 notes from the cache, and the panel watches the paths of all of them.
- A changed target rewrites the balance of past weeks.
- An unmarked holiday counts as missing time until it leaves the period after 5 weeks.
