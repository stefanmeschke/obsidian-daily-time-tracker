# work-balance Specification

## Purpose

Show the user whether they recently worked more or less than their target.

## Requirements

### Requirement: Set the target
The settings tab SHALL let the user set weekly hours and working days, by default 40 hours and Monday to Friday. A working day's target SHALL be the weekly hours divided by the number of working days, other days' targets 0. A change SHALL apply to past weeks too.

#### Scenario: Default
- **WHEN** nothing is configured
- **THEN** Monday to Friday have a target of 8 h and the weekend 0 h

#### Scenario: Part time
- **WHEN** the user sets 24 h and Monday to Wednesday
- **THEN** those days have a target of 8 h and the others 0 h

#### Scenario: Invalid target
- **WHEN** the user enters negative or non-numeric hours, or deselects every working day
- **THEN** the previous setting is kept

### Requirement: Mark a day off
The panel SHALL let the user mark and unmark the selected day as off. The mark SHALL be stored as `day-off` in that day's daily note, and the day's target SHALL then be 0.

#### Scenario: Mark
- **WHEN** the user marks a day without a daily note as off
- **THEN** the note is created with `day-off` set and the day's target is 0

#### Scenario: Unmark
- **WHEN** the user unmarks the day
- **THEN** the property is removed and the day has its normal target

### Requirement: Show the current week
The panel SHALL show the finished time of the current week, Monday to Sunday, against the sum of its days' targets.

#### Scenario: Week total
- **WHEN** the target is 40 h, one working day this week is off and 20 h are finished
- **THEN** the panel shows 20 h of 32 h

### Requirement: Show the recent balance
The panel SHALL show worked time minus target over the current week and the 4 weeks before it, up to yesterday. Days before the first day in that period with an entry or a day-off mark SHALL NOT count.

#### Scenario: Overtime and missing time
- **WHEN** the counted days have 9 h, 6 h and 8 h against 8 h each
- **THEN** the balance is -1 h

#### Scenario: Today
- **WHEN** today has finished entries
- **THEN** the balance does not change

#### Scenario: Free day
- **WHEN** 3 h are worked on a day off
- **THEN** the balance includes +3 h

#### Scenario: Recently started
- **WHEN** the first entry in the period is from last Wednesday
- **THEN** earlier days do not count

#### Scenario: Older than the period
- **WHEN** an entry is changed in a week before the period
- **THEN** the balance does not change

#### Scenario: No data
- **WHEN** the period has no entry and no day-off mark before today
- **THEN** the balance is 0

### Requirement: Keep the balance current
The week total and balance SHALL update when entries, days off or the target change, and SHALL NOT update periodically.

#### Scenario: Past entry edited
- **WHEN** an entry within the period is changed while the panel is open
- **THEN** the balance reflects it
