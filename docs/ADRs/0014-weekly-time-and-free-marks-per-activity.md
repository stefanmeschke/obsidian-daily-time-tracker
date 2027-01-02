# 0014. Keep a weekly time and free marks per activity

- Status: accepted
- Date: 2027-01-02
- Supersedes: 0012

## Context

One global target does not say whether the intended time goes into each activity. No overall target is wanted.

## Decision

An activity optionally has a weekly time in the settings: hours, a kind (target or limit) and a spread (week or weekdays). A free day is a property of the daily note, `activities-off`, that lists activity ids. Figures are still computed from the notes on each redraw, nothing is stored. The bulk action writes the same per-activity marks. There is no migration code for the global settings or for `day-off`.

## Alternatives considered

- Keeping the global target next to the new ones: two sources of truth for what was expected.
- A day-wide free mark: cannot free one activity only.

## Consequences

- A redraw reads up to 42 notes, as the selected week can lie outside the balance period.
- A changed weekly time rewrites the balance of past weeks.
- The API changed its members and stays at version 1, as nothing is released yet.
