# 0013. Expose a small versioned plugin API

- Status: accepted
- Date: 2026-12-31
- Supersedes: none

## Context

Users want to draw their own diagrams of tracked time, for example with Dataview, and other scripts may want to start and stop tracking. Without an API they would parse the frontmatter of daily notes and resolve activity ids themselves. Whatever is exposed becomes a commitment to callers the plugin cannot see.

## Decision

The plugin instance has an `api` property, the Obsidian convention (`app.plugins.plugins['daily-time-tracker'].api`), documented in `docs/api.md`. It is a frozen facade, created in `onload`, over the tracker: `version`, `getActivities`, `getDays`, `getRunning`, `getBalance`, `start`, `stop` and `setDayOff`.

- Results are plain objects built on every call (minutes as numbers, times as local ISO text with offset), so a caller cannot change plugin state through them.
- Reads are asynchronous, so that the implementation can change without breaking callers; only `getActivities`, which reads the settings in memory, is synchronous. No method uses `this`.
- Scripts are not type checked, so every argument is validated and a failure names the problem. `getDays` reads at most 366 days, as it reads a note per day.
- Reads never create notes. Writes reuse the tracker operations that the panel and the commands use.
- `version` is 1 and increases only for a breaking change: removing or renaming a member or field, or changing a meaning or unit. New members and fields are not breaking, and callers ignore fields they do not know.
- Out of scope: editing entries, events and a global variable.

## Alternatives considered

- Parsing the notes in each script: duplicates the entry format, the activity ids and the day-off rules.
- Exposing the tracker: leaks internals, milliseconds and live objects.
- A semver string: callers only need to know whether they are compatible.
- Events: Dataview does not redraw on them anyway.

## Consequences

- Names, fields, units and failure conditions of the API are frozen until a version 2.
- The 366-day limit can be raised later without breaking callers.
- Any script in the vault can start and stop tracking, which it could also do by editing notes.
