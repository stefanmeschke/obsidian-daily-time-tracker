# plugin-api Specification

## Purpose

Let scripts and other plugins read tracked time and control tracking through a documented, stable interface.

## Requirements

### Requirement: Expose a versioned API
While enabled, the plugin SHALL expose an API with a version number at `app.plugins.plugins['daily-time-tracker'].api`. Its results SHALL be copies, so changing them changes nothing in the plugin or notes.

#### Scenario: Access
- **WHEN** a script accesses the API
- **THEN** it reads version 1

#### Scenario: Changed result
- **WHEN** a script changes a returned object and reads again
- **THEN** it gets the original data

### Requirement: Read activities
The API SHALL return all activities with id, name and whether they are removed.

#### Scenario: Removed activity
- **WHEN** "Support" was removed
- **THEN** it is returned as removed

### Requirement: Read days
The API SHALL return each day of a date range given as `YYYY-MM-DD`, with entries, worked minutes, target minutes and day-off mark. An entry has activity id and name, start, end and minutes. Worked minutes SHALL count finished entries only. Reading SHALL NOT create or change notes.

#### Scenario: Week
- **WHEN** a script reads Monday to Sunday and only Monday has a daily note
- **THEN** seven days are returned in order, six of them without entries, and no note is created

#### Scenario: Unknown activity
- **WHEN** an entry refers to an unknown activity id
- **THEN** its name is "Unknown activity"

#### Scenario: Invalid range
- **WHEN** a date is malformed or the end is before the start
- **THEN** the call fails with a message naming the problem

### Requirement: Read status
The API SHALL return the running entry, or nothing, and the recent balance in minutes as the panel shows it.

#### Scenario: Running
- **WHEN** an entry is running
- **THEN** its activity and start are returned with no end

#### Scenario: Balance
- **WHEN** a script reads the balance
- **THEN** it equals the panel's balance

### Requirement: Control tracking
The API SHALL start an activity by id or name, stop the running entry, and set or clear a day-off mark, with the same rules as the panel. Starting the running activity and stopping when nothing runs SHALL change nothing.

#### Scenario: Start and stop
- **WHEN** a script starts "Work" and later stops
- **THEN** the daily note holds the finished entry

#### Scenario: Unknown or removed activity
- **WHEN** a script starts an activity that does not exist or was removed
- **THEN** the call fails and nothing changes

#### Scenario: Day off
- **WHEN** a script sets a day off and then clears it
- **THEN** the note's mark follows

### Requirement: Document the API
The repository SHALL document every API member and include `dataviewjs` examples that draw a Mermaid diagram of a day and of a week.

#### Scenario: Examples work
- **WHEN** the documented examples run against tracked data
- **THEN** each produces a diagram Mermaid can parse
