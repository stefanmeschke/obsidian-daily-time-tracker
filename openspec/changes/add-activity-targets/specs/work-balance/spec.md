## REMOVED Requirements

### Requirement: Set the target
**Reason**: Replaced by the weekly time of each activity.
**Migration**: Set weekly hours on the activities.

### Requirement: Mark a day off
**Reason**: Days are no longer free as a whole.
**Migration**: Mark the day free per activity. Existing `day-off` properties are ignored and can be removed with `mise run vault:remove-day-off`.

### Requirement: Show the current week
**Reason**: No overall target exists.
**Migration**: See the week of each activity.

## ADDED Requirements

### Requirement: Mark an activity free on a day
The panel SHALL let the user mark and unmark a distributed activity as free on any of its selected weekdays. The mark SHALL be stored in the `activities-off` list of that day's daily note. The activity's share of that day SHALL then be 0 and SHALL NOT move to other days. Other activities SHALL be unaffected.

#### Scenario: Mark
- **WHEN** "Work" has 20 h over Monday to Friday and the user marks it free on a Monday without a daily note
- **THEN** the note is created, Monday's share is 0 and that week's target is 16 h

#### Scenario: Other activity
- **WHEN** "Work" is marked free on a day
- **THEN** "Study" keeps its share of that day

#### Scenario: Unmark
- **WHEN** the user unmarks the only free activity of a day
- **THEN** the property is removed and the share is restored

#### Scenario: Not distributed
- **WHEN** an activity has no weekly time or a week-only one
- **THEN** it cannot be marked free

### Requirement: Mark all activities free for a period
The panel and a "Set free period" command SHALL let the user choose a first and last date, preselecting the panel's selected day or, for the command, today, and mark or unmark every distributed activity that is not removed. Each day SHALL be changed only for the activities that have a share on its weekday. The plugin SHALL say how many days changed. It SHALL reject a last date before the first and a period longer than 366 days.

#### Scenario: Vacation
- **WHEN** all distributed activities use Monday to Friday and the user marks two weeks, Monday to Sunday, as free
- **THEN** the 10 weekdays are marked for each of them and no note is created for a weekend day

#### Scenario: Different weekdays
- **WHEN** "Work" has Monday and Tuesday, "Study" only Tuesday, and the user marks a Monday
- **THEN** only "Work" is marked free on that day

#### Scenario: Unmark a period
- **WHEN** the user unmarks a period that contains free marks
- **THEN** the marks of all distributed activities in it are removed

#### Scenario: Week only
- **WHEN** the period is marked free
- **THEN** week-only targets and limits are unchanged

#### Scenario: Invalid period
- **WHEN** the last date is before the first or the period is longer than 366 days
- **THEN** no note changes and the reason is shown

#### Scenario: Cancel
- **WHEN** the user closes the dialog
- **THEN** no note changes

### Requirement: Show each activity's week
For each activity with a weekly time that is not removed, the panel SHALL show the finished time of the selected day's week, Monday to Sunday, against the weekly time less free shares. A distributed activity SHALL also show the selected day's finished time against its share. A limit SHALL be shown as exceeded when the finished time is greater. No sum across activities' weekly times SHALL be shown.

#### Scenario: Time on an unselected day
- **WHEN** "Work" is distributed over Monday and Tuesday and 2 h are worked on Wednesday
- **THEN** the 2 h count in the week

#### Scenario: Limit exceeded
- **WHEN** "Meetings" has a limit of 5 h per week and 6 h are finished
- **THEN** the panel shows 6 h of 5 h as exceeded

#### Scenario: No weekly time
- **WHEN** an activity has no weekly time
- **THEN** it has no week figure

## MODIFIED Requirements

### Requirement: Show the recent balance
The panel SHALL show for each activity with a target its finished time minus target. A distributed target SHALL count the current week up to yesterday and the 4 weeks before it. A week-only target SHALL count the 4 weeks before the current one. Days, or weeks for a week-only target, before the first in the period with an entry or free mark of that activity SHALL NOT count. A limit SHALL have no balance.

#### Scenario: Overtime and missing time
- **WHEN** the counted days of a target of 8 h per day have 9 h, 6 h and 8 h
- **THEN** its balance is -1 h

#### Scenario: Today
- **WHEN** today has finished entries
- **THEN** the balance of a distributed target does not change

#### Scenario: Running week
- **WHEN** time is finished on a week-only target in the current week
- **THEN** its balance does not change

#### Scenario: Recently started
- **WHEN** a week-only target of 3 h has its first entry of 4 h in the previous week
- **THEN** its balance is +1 h

#### Scenario: Free day
- **WHEN** 3 h are worked on a day on which the activity is marked free
- **THEN** its balance includes +3 h

#### Scenario: Older than the period
- **WHEN** an entry is changed in a week before the period
- **THEN** the balance does not change

#### Scenario: Limit
- **WHEN** an activity has a limit
- **THEN** no balance is shown for it

#### Scenario: No data
- **WHEN** the period has no entry and no free mark of the activity
- **THEN** its balance is 0

### Requirement: Keep the balance current
The week figures and balances SHALL update when entries, free marks or weekly times change, and SHALL NOT update periodically.

#### Scenario: Past entry edited
- **WHEN** an entry within the period is changed while the panel is open
- **THEN** the activity's balance reflects it
