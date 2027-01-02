# Proposal

## Why

Newer versions leave obsolete data in the user's vault. The user needs a safe, visible way to update it.

## What Changes

- The settings tab lists migrations, each with its state.
- Every migration has a dry run that shows the changes, followed by an apply.
- A migration can be applied successfully only once.
- First migration: remove the old `day-off` property from daily notes. If there is exactly one activity, each day off becomes a free mark of that activity.

Nothing is migrated without the user's action. Out of scope: undo, conversion of `day-off` when there are several activities.

Implement after `add-activity-targets`, which makes `day-off` obsolete.

## Capabilities

### New Capabilities

- `migrations`: list, dry run and apply data migrations.

### Modified Capabilities

None.

## Impact

Settings tab, plugin data, frontmatter of daily notes, README.
