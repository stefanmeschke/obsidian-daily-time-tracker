# local-deployment Specification

## Purpose

Let a developer try the current state of the plugin in their own Obsidian vault with one command.

## Requirements

### Requirement: Local release
`mise run release:local` SHALL build the plugin and copy its release files into the plugin folder of the vault named by `OBSIDIAN_VAULT_PATH`, leaving the plugin's stored data and all other vault content unchanged.

#### Scenario: Install
- **WHEN** `OBSIDIAN_VAULT_PATH` names a vault and the task runs
- **THEN** `.obsidian/plugins/daily-time-tracker/` in that vault holds the new `main.js`, `manifest.json` and `styles.css`

#### Scenario: Existing data
- **WHEN** the plugin folder already has a `data.json`
- **THEN** it is unchanged after the task

#### Scenario: No vault
- **WHEN** `OBSIDIAN_VAULT_PATH` is unset or has no `.obsidian` folder
- **THEN** the task fails with a message saying how to set it, and writes nothing

### Requirement: Local configuration
The repository SHALL document local settings in `.env.example` and SHALL NOT track `.env`.

#### Scenario: New checkout
- **WHEN** a developer copies `.env.example` to `.env` and fills in the path
- **THEN** the local release works and Git ignores the file
