# 0008. Store time entries in the daily note's frontmatter

- Status: accepted
- Date: 2026-12-31
- Supersedes: none

## Context

The plugin books time on activities and keeps the data in the user's vault, in the daily notes. [0004](0004-activities-have-stable-ids.md) left open whether entries refer to the id or the name of an activity. Entries must give correct durations across daylight saving changes and be readable by queries.

## Decision

Each entry is an item of the `time-entries` list in the frontmatter of the daily note of the day it starts on:

```yaml
time-entries:
  - activity: 3f2a9c1e-...
    start: 2026-12-30T09:00+01:00
    end: 2026-12-30T17:00+01:00
```

- `activity` is the activity id, so renames do not touch notes.
- Times are local, to the minute, with the UTC offset.
- The running entry has no `end`.
- Entries over midnight are split per day when they are stopped.
- Notes are read through `metadataCache` and written through `fileManager.processFrontMatter`. Items the plugin cannot read stay in the list untouched and are not counted.

## Alternatives considered

- Activity name instead of id: breaks old entries on rename.
- One string per entry (`2026-12-30 09:00-17:00 Work`): looks better in the Properties view, but is harder to query and has no offset.
- A key called `time`: the user's meeting notes already use it.

## Consequences

- The Properties view cannot edit lists of objects; entries are edited in the panel or in source mode.
- Notes and queries show activity ids.
- `processFrontMatter` rewrites the frontmatter: values are kept, but YAML comments and the original quoting and formatting of the frontmatter are lost on the first write. The text below the frontmatter is not touched.
- A note whose frontmatter cannot be parsed is not changed, and the user is told.
