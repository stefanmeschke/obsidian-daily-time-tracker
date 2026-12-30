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

### Requirement: Placeholder content
The panel SHALL show the title "Daily Time Tracker" and a short message that time tracking is not available yet.

#### Scenario: View the panel
- **WHEN** the panel is open
- **THEN** the title and the message are shown
