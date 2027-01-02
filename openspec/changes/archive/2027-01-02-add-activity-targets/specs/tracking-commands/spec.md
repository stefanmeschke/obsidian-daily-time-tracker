## REMOVED Requirements

### Requirement: Toggle day off command
**Reason**: Days are no longer free as a whole.
**Migration**: Use "Toggle free day".

## ADDED Requirements

### Requirement: Toggle free day command
The plugin SHALL provide a "Toggle free day" command that asks for a distributed activity and a date, preselecting today. On confirmation it SHALL mark the activity free on that day, or unmark it if marked, and say which happened. A date outside the activity's selected weekdays SHALL be rejected with the reason.

#### Scenario: Mark today
- **WHEN** the user picks "Work" and confirms the preselected date
- **THEN** "Work" is marked free today

#### Scenario: Unmark
- **WHEN** the user picks "Work" and a date on which it is marked free
- **THEN** the mark is removed

#### Scenario: Unselected weekday
- **WHEN** the user picks a weekday on which "Work" has no share
- **THEN** no note changes and the reason is shown

#### Scenario: Cancel
- **WHEN** the user closes the dialog
- **THEN** no note changes

#### Scenario: No distributed activity
- **WHEN** no activity is distributed and the user runs the command
- **THEN** the user is told so
