## ADDED Requirements

### Requirement: Remove the old day-off property
`mise run vault:remove-day-off` SHALL find the daily notes that have a `day-off` frontmatter property in the vault named by `OBSIDIAN_VAULT_PATH`, using the folder and date format of the core Daily notes settings. Without `--apply` it SHALL only list them. With `--apply` it SHALL remove that property and leave everything else unchanged.

#### Scenario: Preview
- **WHEN** the task runs without `--apply`
- **THEN** the affected notes are listed and no file changes

#### Scenario: Apply
- **WHEN** a daily note has `day-off`, other properties and text, and the task runs with `--apply`
- **THEN** only `day-off` is gone

#### Scenario: Other notes
- **WHEN** a note that is not a daily note has `day-off`
- **THEN** it is unchanged

#### Scenario: Run again
- **WHEN** no daily note has `day-off`
- **THEN** the task says so and changes nothing

#### Scenario: No vault
- **WHEN** `OBSIDIAN_VAULT_PATH` is unset or has no `.obsidian` folder
- **THEN** the task fails with a message saying how to set it, and writes nothing
