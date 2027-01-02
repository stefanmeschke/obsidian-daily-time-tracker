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

#### Scenario: Restore a removed activity
- **WHEN** the user removed "Support" and adds "support"
- **THEN** the removed activity is listed again as "support", and its earlier entries show that name

### Requirement: Rename an activity
The settings tab SHALL let the user rename an activity, applying the same name rules as when adding one.

#### Scenario: Valid rename
- **WHEN** the user renames "Support" to "Customer support"
- **THEN** the activity shows the new name in the same position

#### Scenario: Invalid rename
- **WHEN** the user renames an activity to an empty or duplicate name
- **THEN** the activity keeps its previous name

### Requirement: Remove an activity
The settings tab SHALL let the user remove an activity. A removed activity SHALL NOT be offered for new entries, and existing entries SHALL keep showing its name.

#### Scenario: Remove
- **WHEN** the user removes "Support"
- **THEN** "Support" no longer appears in the list or in the panel's start actions

#### Scenario: Old entries
- **WHEN** an entry exists for "Support" and the user removes "Support"
- **THEN** the entry still shows "Support"

### Requirement: Persist activities
The plugin SHALL keep the activity list across restarts. On first use the list SHALL be empty.

#### Scenario: Restart
- **WHEN** the user adds an activity and restarts Obsidian
- **THEN** the activity is still listed

#### Scenario: First use
- **WHEN** the user opens the settings tab before adding anything
- **THEN** no activities are listed

### Requirement: Set a weekly time
The settings tab SHALL let the user give each activity no weekly time, the default, or a positive number of weekly hours. An activity with weekly hours SHALL have a kind, target (default) or limit, and a spread, week (default) or distributed. A distributed activity SHALL have at least one selected weekday, by default Monday to Friday. A change SHALL apply to past weeks too.

#### Scenario: New activity
- **WHEN** the user adds "Support"
- **THEN** it has no weekly time

#### Scenario: Distributed target
- **WHEN** the user sets "Work" to a target of 10 h distributed over Monday and Tuesday
- **THEN** Monday and Tuesday have a share of 5 h and the other days 0 h

#### Scenario: Week only
- **WHEN** the user sets "Sport" to a target of 3 h per week
- **THEN** no day has a share and the week has 3 h

#### Scenario: Remove the weekly time
- **WHEN** the user clears the weekly hours of "Work"
- **THEN** "Work" has no weekly time and its entries are unchanged

#### Scenario: Invalid value
- **WHEN** the user enters zero, negative or non-numeric hours, or deselects every weekday of a distributed activity
- **THEN** the previous setting is kept
