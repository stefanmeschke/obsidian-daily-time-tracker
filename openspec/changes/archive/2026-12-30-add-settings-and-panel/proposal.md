## Why

This first feature iteration adds the two surfaces later time tracking builds on: a place to manage the activities time is booked on, and a panel where tracking will happen.

## What Changes

- Add a settings tab to add, rename and remove activities. An activity has only a name.
- Add a side panel, opened by a command or a ribbon icon, that shows a placeholder.
- Cover every spec scenario with an automated test.

Depends on `modernize-toolchain` and `add-test-setup`.

Not part of this change: booking time, reading or writing daily notes, and using the Daily notes core plugin configuration.

## Capabilities

### New Capabilities

- `activity-settings`: manage the list of activities time can be booked on.
- `tracker-panel`: open the plugin's side panel.

### Modified Capabilities

None.

## Impact

`src/main.ts`, `src/settings.ts`, a new view module under `src/ui/`, and `README.md`. No new dependencies.
