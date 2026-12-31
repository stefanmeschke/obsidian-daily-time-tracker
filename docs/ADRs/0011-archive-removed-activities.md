# 0011. Archive removed activities

- Status: accepted
- Date: 2026-12-31
- Supersedes: none

## Context

Entries refer to activities by id ([0008](0008-store-entries-in-daily-note-frontmatter.md)), and old entries must keep showing the name of an activity that the user removed. Finding out whether an activity has entries needs a vault scan.

## Decision

Removing an activity sets `archived: true` on it, used or not. Archived activities are hidden in the settings and in the panel's start actions but still name old entries. Adding a name that an archived activity has restores that activity with the new spelling, at the end of the list. A renamed activity cannot take the name of an archived one.

## Alternatives considered

- Deleting unused activities only: needs the vault scan.
- Deleting and showing "Unknown activity": loses the name of old entries.

## Consequences

- Archived activities stay in the plugin data for good.
- Two activities cannot share a name, active or archived.
