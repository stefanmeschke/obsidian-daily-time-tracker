# Design

## Context

`book-time` provides start and stop, `work-balance` provides marking a day off.

## Goals / Non-Goals

**Goals:** commands call the same operations as the panel. **Non-Goals:** date ranges, one command per activity, default hotkeys.

## Decisions

- Command ids `start-tracking`, `stop-tracking`, `toggle-day-off`; they are stable once released.
- Commands are always listed and show a notice when there is nothing to do. Hiding them with `checkCallback` would give no feedback from a hotkey or toolbar button.
- Pick activities with `SuggestModal`; ask the date in a `Modal` with a native date input.

## Risks / Trade-offs

- Marking a vacation takes one run per day → acceptable; ranges can follow.
