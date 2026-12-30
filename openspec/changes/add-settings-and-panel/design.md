## Context

`modernize-toolchain` leaves an empty plugin and `add-test-setup` provides the test harness. The plugin must run on desktop and mobile.

## Goals / Non-Goals

**Goals:** activity management and an openable panel, following AGENTS.md.

**Non-Goals:** booking time, daily note access, showing activities in the panel.

## Decisions

- Store activities in plugin data as `activities: { id: string; name: string }[]`. A stable id lets later changes survive a rename. Plain strings would be simpler but tie bookings to the name.
- Generate ids without Node APIs.
- Implement the panel as an `ItemView` in `src/ui/`, reusing an existing leaf of its view type before creating one.
- `minAppVersion` is 1.16.2, so APIs up to that version are allowed.
- Build the settings tab with the declarative settings API (`getSettingDefinitions()`), using its list for adding and deleting. `display()` is deprecated since Obsidian 1.13.
- Add and rename through a dialog, so a name is validated and saved only on submit. An inline text control would save every keystroke, and an abandoned rename would not keep the previous name.
- Do not detach the panel's leaves in `onunload`, per the Obsidian plugin guidelines.

## Risks / Trade-offs

- Name validation is pure logic and gets unit tests. Settings, persistence and panel scenarios get integration or end-to-end tests.

## Open Questions

For the booking change, not blocking this one:

- Bookings are meant to live in daily note properties. Which property shape, and do they reference an activity by id or name?
- Folder and date format are meant to come from the Daily notes core plugin. How should the plugin behave when it is disabled?
