# tracker-panel Specification

## Purpose

Give the user a side panel that will host time tracking.

## Requirements

### Requirement: Open the panel
The plugin SHALL provide a command and a ribbon icon that open the panel in the right sidebar.

#### Scenario: Open by command
- **WHEN** the panel is closed and the user runs the open panel command
- **THEN** the panel opens in the right sidebar and is visible

#### Scenario: Open by ribbon icon
- **WHEN** the user selects the ribbon icon
- **THEN** the panel opens in the right sidebar and is visible

### Requirement: Single panel
The plugin SHALL NOT create a second panel while one exists.

#### Scenario: Open again
- **WHEN** the panel already exists and the user opens it again
- **THEN** the existing panel is revealed

### Requirement: Start and stop from the panel
The panel SHALL offer one action per activity to start it and, while an entry runs, show its activity and start and offer to stop it, whichever day is selected.

#### Scenario: Start and stop
- **WHEN** the user selects "Work" and then selects stop
- **THEN** the panel shows "Work" as running, then a finished entry

#### Scenario: No activities
- **WHEN** there are no activities
- **THEN** the panel says to add one in the settings

### Requirement: Show a day
The panel SHALL show the selected day's entries in order of start, and the total duration of the finished ones. It SHALL show today unless the user picks another day. An entry whose activity is not known SHALL show as "Unknown activity".

#### Scenario: Today's total
- **WHEN** today has entries of 2 h and 1 h 30 min and a running one
- **THEN** all three are listed and the total is 3 h 30 min

#### Scenario: Pick a day
- **WHEN** the user picks a past day
- **THEN** that day's entries and total are shown

### Requirement: Edit entries
The panel SHALL let the user add, change and delete entries of the selected day, setting activity, start and end. An end of 00:00 means the end of the day.

#### Scenario: Add to a past day
- **WHEN** the user picks a past day and adds "Work" from 09:00 to 17:00
- **THEN** that day's note has the entry

#### Scenario: Change and delete
- **WHEN** the user changes an entry's end, and later deletes the entry
- **THEN** the note and the total reflect each step

#### Scenario: Change the running entry
- **WHEN** the user changes the running entry's start to an earlier time
- **THEN** it keeps running from that time

### Requirement: Reject invalid edits
The panel SHALL reject a manual change that ends at or before its start, overlaps another entry including the running one, or lets the running entry start in the future, and SHALL say why.

#### Scenario: End before start
- **WHEN** the user enters 17:00 to 09:00
- **THEN** nothing is saved and the reason is shown

#### Scenario: Overlap
- **WHEN** an entry covers 09:00 to 12:00 and the user adds 11:00 to 13:00
- **THEN** nothing is saved and the reason is shown

### Requirement: Update only on changes
The panel SHALL update when entries or activities change and SHALL NOT update periodically. When the user returns to the app or panel on a new day, a panel showing today SHALL show the new day.

#### Scenario: Note edited
- **WHEN** an entry is changed in the note while the panel is open
- **THEN** the panel shows the change

#### Scenario: Idle
- **WHEN** an entry is running and nothing changes
- **THEN** the panel content is not redrawn

#### Scenario: New day
- **WHEN** the date changes and the user returns to the panel showing today
- **THEN** it shows the new date
