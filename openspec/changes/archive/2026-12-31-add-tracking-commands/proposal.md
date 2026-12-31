# Proposal

## Why

Starting, stopping and marking a day off need the panel. Commands make them reachable from the command palette, hotkeys and the mobile toolbar.

## What Changes

- **Start tracking** command.
- **Stop tracking** command.
- **Toggle day off** command that asks for a date, preselecting today.

The panel actions stay as they are.

Builds on `book-time` and `work-balance`, which must be implemented first.

## Capabilities

### New Capabilities

- `tracking-commands`: commands for starting, stopping and marking a day off.

### Modified Capabilities

None.

## Impact

Command registration and two small dialogs. No new data or dependencies.
