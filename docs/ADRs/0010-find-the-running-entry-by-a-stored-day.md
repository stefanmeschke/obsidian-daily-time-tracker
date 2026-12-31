# 0010. Find the running entry by a stored day

- Status: accepted
- Date: 2026-12-31
- Supersedes: none

## Context

The running entry lives in a daily note and must survive restarts, sync and edits of the note, while the plugin does no work at startup and scans no vault.

## Decision

The note is the truth: an entry without `end` is running. The plugin data only keeps `running: { date }`, the day of its note, to find it without a search. When the entry at that day is gone or the day is missing (data not synced), the notes of today and yesterday are searched, and the stored day is corrected or cleared. This happens when the panel opens, on a start, a stop or an edit, and after the plugin data changed on another device. All writes go through one queue, so double clicks cannot create two running entries. A stop writes the later days first and ends the original entry last, so a failure leaves it running and the stop can be repeated.

## Alternatives considered

- A search of all notes for open entries: needs a vault scan.
- Keeping the running entry only in the plugin data: lost or wrong when the note is edited or synced.

## Consequences

- A note whose frontmatter cannot be read may hold the running entry, so the stored day is kept and starting or stopping is refused until the note is fixed.
- An entry that runs longer than yesterday and has no stored day is not found.
- With two running entries after a sync conflict, the one at the stored day is stopped; the other stays visible and editable in its day.
