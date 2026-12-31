# Spec Delta

## MODIFIED Requirements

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

### Requirement: Remove an activity
The settings tab SHALL let the user remove an activity. A removed activity SHALL NOT be offered for new entries, and existing entries SHALL keep showing its name.

#### Scenario: Remove
- **WHEN** the user removes "Support"
- **THEN** "Support" no longer appears in the list or in the panel's start actions

#### Scenario: Old entries
- **WHEN** an entry exists for "Support" and the user removes "Support"
- **THEN** the entry still shows "Support"
