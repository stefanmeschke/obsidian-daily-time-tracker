# tracking-commands Specification

## Purpose

Let the user track time and mark days off without opening the panel.

## Requirements

### Requirement: Start command
The plugin SHALL provide a "Start tracking" command. With one activity it SHALL start it directly, with several it SHALL let the user pick one. Removed activities SHALL NOT be offered. Choosing the running activity SHALL change nothing.

#### Scenario: One activity
- **WHEN** "Work" is the only activity and the user runs the command
- **THEN** "Work" is running

#### Scenario: Several activities
- **WHEN** "Work" and "Support" exist and the user runs the command and picks "Support"
- **THEN** "Support" is running

#### Scenario: Cancel
- **WHEN** the user closes the list without picking
- **THEN** nothing changes

#### Scenario: Already running
- **WHEN** "Work" is running and the user starts "Work" by command
- **THEN** the running entry keeps its start and the user is told it is already running

#### Scenario: No activities
- **WHEN** there are no activities and the user runs the command
- **THEN** the user is told to add one in the settings

### Requirement: Stop command
The plugin SHALL provide a "Stop tracking" command that stops the running entry the same way as the panel does.

#### Scenario: Stop
- **WHEN** an entry is running and the user runs the command
- **THEN** the entry is ended and nothing is running

#### Scenario: Nothing running
- **WHEN** nothing is running and the user runs the command
- **THEN** no note changes and the user is told nothing is running

### Requirement: Toggle day off command
The plugin SHALL provide a "Toggle day off" command that asks for a date, preselecting today. On confirmation it SHALL mark that day as off, or unmark it if marked, and say which happened.

#### Scenario: Mark today
- **WHEN** the user runs the command and confirms the preselected date
- **THEN** today is marked as off

#### Scenario: Another date
- **WHEN** the user picks a date that is marked as off and confirms
- **THEN** that day is no longer marked

#### Scenario: Cancel
- **WHEN** the user closes the dialog
- **THEN** no note changes
