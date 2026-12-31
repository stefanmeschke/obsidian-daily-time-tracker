# Proposal

## Why

Tracked time alone does not say whether the user works too much or too little. A rough, recent balance against a target answers that.

## What Changes

- Settings for weekly target hours and working days.
- Mark a day as off in its daily note.
- The panel shows this week's total against its target, and a balance over this week and the 4 before it.

It is a personal indicator, not an accounting record. Out of scope: running total over all history, opening balance, half days, public holiday calendars, target history.

Builds on `book-time`, which must be implemented first.

## Capabilities

### New Capabilities

- `work-balance`: target hours, days off, week total and recent balance.

### Modified Capabilities

None.

## Impact

Plugin settings and settings tab, the panel, a `day-off` frontmatter property in daily notes. Reads at most 35 daily notes. No new dependencies.
