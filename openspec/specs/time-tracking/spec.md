# time-tracking Specification

## Purpose

Record the time worked on activities as entries in the user's daily notes.

## Requirements

### Requirement: Store entries in the daily note
The plugin SHALL store each entry in the `time-entries` frontmatter property of the daily note of the day it starts on, with the activity id, the start and, once stopped, the end. Times SHALL be local, to the minute, with date and UTC offset. The rest of the note MUST stay unchanged.

#### Scenario: Stored entry
- **WHEN** the user starts an activity and today's note has other properties and text
- **THEN** `time-entries` holds the activity id and start, and the rest is unchanged

#### Scenario: Unreadable frontmatter
- **WHEN** the note's frontmatter cannot be parsed and the user starts an activity
- **THEN** the note is unchanged and the user is told why

### Requirement: Find and create daily notes
The plugin SHALL locate daily notes by the folder and date format of the core Daily notes settings, using that plugin's defaults if unset. It SHALL create a missing note, and its folders, from the configured template when it has to write to it.

#### Scenario: Missing note
- **WHEN** the format is `YYYY/WW/YYYY-MM-DD`, a template is set, today's note is missing and the user starts an activity
- **THEN** the note is created at that path with the template's content, its date placeholders filled, and the entry

#### Scenario: Reading does not create
- **WHEN** the user views a day that has no daily note
- **THEN** no note is created

### Requirement: Start an activity
The plugin SHALL let the user start an activity, creating a running entry that begins now. Only one entry SHALL run at a time.

#### Scenario: Start
- **WHEN** nothing is running and the user starts "Work"
- **THEN** a running entry for "Work" exists in today's note

#### Scenario: Switch
- **WHEN** "Work" is running and the user starts "Support"
- **THEN** "Work" ends now and "Support" runs from now

### Requirement: Stop the running entry
The plugin SHALL let the user stop the running entry, ending it now without asking. An entry that would start and end in the same minute SHALL be discarded.

#### Scenario: Stop
- **WHEN** an entry is running and the user stops it
- **THEN** the entry has the current time as its end and nothing is running

#### Scenario: Immediate stop
- **WHEN** the user stops in the same minute as the start
- **THEN** the entry is removed

### Requirement: Split at midnight
When a running entry is stopped on a later day, the plugin SHALL split it into one entry per day, each but the last ending at the following midnight and each but the first starting at midnight.

#### Scenario: Over midnight
- **WHEN** an entry started yesterday at 22:00 is stopped today at 01:00
- **THEN** yesterday's note has 22:00 to 00:00 and today's note has 00:00 to 01:00

#### Scenario: Several days
- **WHEN** an entry started two days ago is stopped today
- **THEN** all three notes have an entry, the middle one covering the whole day

#### Scenario: Daylight saving change
- **WHEN** an entry covers the night on which clocks move forward
- **THEN** its duration is the time actually elapsed

### Requirement: Keep the running entry
The running entry SHALL remain running across restarts of Obsidian.

#### Scenario: Restart
- **WHEN** an entry is running and Obsidian restarts
- **THEN** the entry can still be stopped

#### Scenario: Ended elsewhere
- **WHEN** the running entry was given an end or deleted by editing the note
- **THEN** nothing is running

### Requirement: Keep entries the plugin cannot read
The plugin SHALL leave unreadable items in `time-entries` unchanged and exclude them from totals.

#### Scenario: Broken item
- **WHEN** a note has one valid entry and one without a start, and the user adds an entry
- **THEN** the broken item is still there and is not counted
