# activity-settings Specification

## Purpose

Let the user maintain the activities that time can be booked on.

## Requirements

### Requirement: Add an activity
The settings tab SHALL let the user add an activity by name. The plugin SHALL trim surrounding whitespace and SHALL reject a name that is empty or matches an existing activity, ignoring case.

#### Scenario: Add a new activity
- **WHEN** the user adds "Support"
- **THEN** "Support" appears at the end of the activity list

#### Scenario: Reject an empty name
- **WHEN** the user adds a name that contains only whitespace
- **THEN** the list is unchanged

#### Scenario: Reject a duplicate name
- **WHEN** "Support" exists and the user adds " support "
- **THEN** the list is unchanged and the user is told the name already exists

### Requirement: Rename an activity
The settings tab SHALL let the user rename an activity, applying the same name rules as when adding one.

#### Scenario: Valid rename
- **WHEN** the user renames "Support" to "Customer support"
- **THEN** the activity shows the new name in the same position

#### Scenario: Invalid rename
- **WHEN** the user renames an activity to an empty or duplicate name
- **THEN** the activity keeps its previous name

### Requirement: Remove an activity
The settings tab SHALL let the user remove an activity.

#### Scenario: Remove
- **WHEN** the user removes "Support"
- **THEN** "Support" no longer appears in the list

### Requirement: Persist activities
The plugin SHALL keep the activity list across restarts. On first use the list SHALL be empty.

#### Scenario: Restart
- **WHEN** the user adds an activity and restarts Obsidian
- **THEN** the activity is still listed

#### Scenario: First use
- **WHEN** the user opens the settings tab before adding anything
- **THEN** no activities are listed
