# Proposal

## Why

One global weekly target does not say whether the user spends the intended time on each activity. What matters is the time per activity.

## What Changes

- Each activity has either no weekly time or one, with a kind and a spread:
  - kind: **target** (to be reached) or **limit** (not to be exceeded)
  - spread: **distributed** over selected weekdays, or **week** only (summed up)
- **BREAKING** The global weekly hours, working days, week total and balance are removed. No overall target is shown anywhere.
- **BREAKING** Free days are marked per activity, and only for distributed activities. The `day-off` property is no longer read.
- A one-time vault task removes the old `day-off` property from daily notes.
- A bulk action marks or unmarks all distributed activities free for a day or a date range.
- Targets show a recent balance per activity. Limits show only the current week and, if distributed, the day.

Out of scope: redistributing a free day to other days, free days for week-only activities, target history.

## Capabilities

### New Capabilities

- `vault-cleanup`: remove obsolete properties from the user's daily notes.

### Modified Capabilities

- `activity-settings`: set a weekly time per activity.
- `work-balance`: per activity instead of global.
- `tracking-commands`: the day-off command marks one activity free.
- `plugin-api`: target, free marks and balance per activity.

## Impact

Settings data and tab, panel, balance logic, commands, API and `docs/api.md`, README, frontmatter of daily notes.
