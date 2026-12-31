# Proposal

## Why

The plugin manages activities but cannot book time on them, so it cannot replace Clockify yet. This change adds tracking in the daily note, staying fast and doing no work that is not needed.

## What Changes

- Start and stop an activity; only one entry runs at a time.
- Entries (activity id, start, end) are stored in the daily note's frontmatter. Entries over midnight are split per day.
- The panel shows a day's entries and total, lets the user pick the day, and add, edit and delete entries.
- **BREAKING**: removing an activity archives it, so old entries keep their name.
- No ticking timer, no periodic updates, no vault scan.

Out of scope: Clockify import, week totals, overtime, notes or billable flags on entries, start and stop commands.

## Capabilities

### New Capabilities

- `time-tracking`: time entries, how they start, stop and split, and how they are stored in daily notes.

### Modified Capabilities

- `tracker-panel`: the placeholder is replaced by tracking, day selection, entry editing and totals.
- `activity-settings`: removing archives the activity; adding an archived name restores it.

## Impact

- `src/`: new modules for entries, daily notes and the running state; panel view rewritten; plugin data gains the running entry's date and an `archived` flag.
- Writes frontmatter in daily notes and may create daily notes. Reads the core Daily notes configuration.
- Tests, `styles.css`, README. No new dependencies.
