# Design

## Context

See proposal.md. ADRs in force: stable activity ids (0004), tests in a real Obsidian (0003), declarative settings (0005). Obsidian has no public API for daily notes.

## Goals / Non-Goals

**Goals:** nothing runs at startup beyond loading plugin data; reads touch only the notes of the days involved; pure time logic is separate from Obsidian.

**Non-Goals:** an index or cache of all entries, conflict resolution between devices.

## Decisions

### Entry format

```yaml
time-entries:
  - activity: 3f2a9c1e-...
    start: 2026-12-30T09:00+01:00
    end: 2026-12-30T17:00+01:00
```

The offset makes durations correct across daylight saving changes. `time` was rejected as a key because the user's meeting notes already use it. One string per entry would look better in the Properties view but is harder to query.

### Read and write

Read through `metadataCache`, write through `fileManager.processFrontMatter`. The panel re-renders on `metadataCache` `changed`, vault rename and delete of the selected day's note, activity changes, and focus or leaf changes if the date moved. No intervals. Writes go through one queue so that double clicks cannot create two running entries.

### Daily notes

Read `<configDir>/daily-notes.json` through the vault adapter, format paths with Obsidian's `moment`, and fill `{{title}}`, `{{date}}` and `{{time}}` (with optional format) in the template, using the entry's date. Alternatives: the private `internalPlugins` API or `obsidian-daily-notes-interface`, which depends on it; both can break without notice.

### Running entry

The truth is an entry without `end`. Plugin data keeps `running: { date }` to find its note without searching. If the pointer is missing (another device, not synced), today's and yesterday's notes are checked when the panel opens. A stale pointer is cleared. `onExternalSettingsChange` reloads plugin data.

### Stopping across days

Write the later days first and end the original entry last, skipping segments that already exist. A failure then leaves the entry running and stop can be repeated.

### Archived activities

`Activity` gains `archived?: true`. All activities are archived on removal, used or not, because knowing which would need a vault scan.

### Modules

`entries.ts` (parse, validate, split, total; no `obsidian` import, unit tested), `daily-notes.ts`, `tracker.ts` (start, stop, edit, running state), `ui/panel-view.ts`, `ui/entry-modal.ts`.

### Testing

Integration tests seed notes and plugin data with past starts instead of faking the clock. Split, daylight saving (fixed `TZ`) and the new-day rule are unit tested where the app cannot be driven; the new-day scenario fakes `Date` in the app window.

## Risks / Trade-offs

- Nested properties show as unsupported in the Properties view → edit in the panel or in source mode.
- Entries show ids in notes and queries → accepted for renames; queries need the id.
- A stop forgotten for weeks creates one note per day → accepted: entries can be deleted in the panel.
- Stopping can create an overlap with an entry added by hand later in the day → shown as is; editing it requires resolving the overlap.
- Sync conflicts can leave two running entries → the pointed-to one is stopped; the other shows in its day and can be edited.
- Templater syntax in the template is not processed by the plugin → the user's template uses core placeholders only.
