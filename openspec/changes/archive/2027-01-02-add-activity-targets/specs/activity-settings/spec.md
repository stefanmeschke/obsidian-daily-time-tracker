## ADDED Requirements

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
