# migrations Specification

## Purpose

Let the user update data of earlier versions safely.

## Requirements

### Requirement: List migrations
The settings tab SHALL list every migration with its description and whether it is pending or applied, with the date of application. No migration SHALL change anything without the user's action.

#### Scenario: Pending
- **WHEN** the user opens the settings tab before applying a migration
- **THEN** it is listed as pending and offers a dry run

#### Scenario: Start of the plugin
- **WHEN** the plugin loads with a pending migration
- **THEN** no note changes

### Requirement: Dry run before apply
Each pending migration SHALL offer a dry run that lists the affected files and their changes without writing anything. Apply SHALL be offered only from the result of a dry run, with a note to back up the vault first.

#### Scenario: Dry run
- **WHEN** the user starts a dry run
- **THEN** the changes are listed and no file or plugin data changes

#### Scenario: Cancel
- **WHEN** the user closes the result without applying
- **THEN** the migration stays pending

#### Scenario: Changed since the dry run
- **WHEN** the set of changes differs at the time of apply
- **THEN** nothing is written and the new result is shown

### Requirement: Apply once
A successfully applied migration SHALL NOT offer a dry run or apply again, also after a restart. An apply that fails for any file SHALL name the file and leave the migration pending.

#### Scenario: Applied
- **WHEN** an apply succeeds and Obsidian restarts
- **THEN** the migration is listed as applied with its date and cannot be run

#### Scenario: Nothing to change
- **WHEN** a dry run finds no changes and the user applies
- **THEN** the migration is marked as applied

#### Scenario: Partial failure
- **WHEN** one note cannot be changed
- **THEN** the user is told which, and the migration stays pending

### Requirement: Remove the old day-off property
A migration SHALL remove the `day-off` frontmatter property from daily notes, located by the core Daily notes settings. If exactly one activity is not removed, it SHALL add that activity to the `activities-off` list of each note where `day-off` was set. It SHALL leave everything else unchanged. The dry run SHALL say for each note whether a free mark is added.

#### Scenario: One activity
- **WHEN** "Work" is the only activity, a daily note has `day-off` set and the migration is applied
- **THEN** `day-off` is gone, `activities-off` holds "Work" and the rest is unchanged

#### Scenario: Several activities
- **WHEN** "Work" and "Study" exist and the migration is applied
- **THEN** only `day-off` is gone

#### Scenario: No activity
- **WHEN** there is no activity and the migration is applied
- **THEN** only `day-off` is gone

#### Scenario: Removed activities
- **WHEN** "Work" exists and "Support" was removed
- **THEN** "Work" counts as the only activity

#### Scenario: Other notes
- **WHEN** a note that is not a daily note has `day-off`
- **THEN** it is unchanged
