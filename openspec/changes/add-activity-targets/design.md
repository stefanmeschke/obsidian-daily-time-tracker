# Design

## Context

ADR 0012 computes one balance from the daily notes against a global target. ADR 0013 exposes it through API version 1. Nothing has been released yet.

## Goals / Non-Goals

**Goals:** weekly time per activity; no overall target.

**Non-Goals:** target history, redistribution of free days, conversion of global settings or `day-off` marks.

## Decisions

- Free marks are stored as `activities-off`, a list of activity ids, in the daily note, next to the entries (as in ADR 0012).
- The bulk action is a shortcut that writes the same per-activity marks. No day-wide mark is stored, so a single activity can be unmarked afterwards. Activities added later are not free in that period.
- The plugin ignores old `day-off` properties and global settings. A mise task removes `day-off` from daily notes, so the plugin needs no migration code and never rewrites notes on its own. Old marks are not converted to free marks.
- A distributed share is the weekly time divided by the number of selected days. Sums are computed unrounded and rounded to minutes for display, so a full week adds up to the weekly time.
- A week-only target counts only completed weeks in the balance. A running week has no meaningful part of the target.
- The API stays at version 1 although members change, because no release exists that callers could depend on.

## Risks / Trade-offs

- A changed weekly time rewrites the balance of past weeks.
- An unmarked holiday counts as missing time for every distributed target.
- The bulk action creates a daily note for every day it marks, future days included.
- Week-only targets cannot be reduced for holidays.
