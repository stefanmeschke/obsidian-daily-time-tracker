# 0005. Use the declarative settings API

- Status: accepted
- Date: 2026-12-30
- Supersedes: none

## Context

`minAppVersion` is 1.16.2. `PluginSettingTab.display()` is deprecated since Obsidian 1.13.

## Decision

Settings tabs implement `getSettingDefinitions()`.

## Alternatives considered

- `display()`: hand-built rows, deprecated, and not in the settings search.

## Consequences

- Obsidian versions before 1.13 cannot show the settings.
- The integration tests find elements in markup that Obsidian renders, which an upgrade can change.
