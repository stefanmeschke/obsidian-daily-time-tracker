# 0009. Read the Daily notes settings from the config file

- Status: accepted
- Date: 2026-12-31
- Supersedes: none

## Context

Entries go into the user's daily notes, which follow the folder, date format and template of the core Daily notes plugin. Obsidian has no public API for that plugin.

## Decision

`src/daily-notes.ts` reads `<configDir>/daily-notes.json` through the vault adapter, formats the path with Obsidian's `moment`, and creates missing notes and folders itself. It fills `{{title}}`, `{{date}}` and `{{time}}` (with optional formats) in the template, with the date of the entry and the current time of day, as the core plugin does. The core plugin does not have to be enabled; without the file the plugin's defaults apply.

## Alternatives considered

- The private `app.internalPlugins` API: can break without notice.
- `obsidian-daily-notes-interface`: depends on that private API and adds a dependency.

## Consequences

- Only the core placeholders are filled; Templater syntax and `{{yesterday}}` stay as written.
- The settings file is read when needed, not cached, so a change of settings applies at once, except to the paths the open panel already watches until it redraws.
- A format of the core plugin that changes would have to be followed here.
