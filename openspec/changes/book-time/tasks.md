# Tasks

## 1. Entry logic

- [x] 1.1 Add `src/entries.ts` to parse, serialize, total and validate entries (order, overlap, future start, unreadable items); verify with unit tests
- [x] 1.2 Add the split at midnight, including several days and daylight saving, and the same-minute discard; verify with unit tests under `TZ=Europe/Berlin`

## 2. Activities

- [x] 2.1 Archive on removal and restore on add, hide archived ones in settings; update unit and settings integration tests for the activity-settings scenarios except "Old entries"

## 3. Daily notes and tracking

- [x] 3.1 Add `src/daily-notes.ts` (configuration, path, create from template); verify with integration tests for "Missing note" and "Reading does not create"
- [x] 3.2 Add `src/tracker.ts` with start, switch, stop, split, running pointer, fallback lookup and write queue; verify with integration tests for every time-tracking scenario, including round trip of the timestamps through frontmatter

## 4. Panel

- [x] 4.1 Replace the placeholder with start and stop actions, running entry, day picker, entry list and total; verify with integration tests for "Start and stop from the panel", "Show a day" and "Old entries", and remove the placeholder test
- [x] 4.2 Add the dialog to add, change and delete entries with validation; verify with integration tests for "Edit entries" and "Reject invalid edits"
- [x] 4.3 Re-render only on the events in design.md and handle the new day; verify with integration tests for "Update only on changes"
- [x] 4.4 Make the panel usable on a narrow mobile sidebar in `styles.css`; verify with `app.emulateMobile(true)` in an integration run
- [ ] 4.5 Update README with tracking and the note format; verify the text matches the behavior

## 5. Wrap-up

- [ ] 5.1 Verify `mise run check` passes
- [ ] 5.2 Record the significant decisions actually made (entry format, daily note access, running state) as ADRs in `docs/ADRs/`
