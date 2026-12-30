# dependency-updates Specification

## Purpose

Keep dependencies current without manual merging, while an update that breaks the plugin stays out of main.

## Requirements

### Requirement: Gated auto-merge
A Dependabot pull request, including a major update, SHALL merge automatically once the `ci` check passes, and `main` SHALL NOT accept a pull request whose `ci` check has not passed.

#### Scenario: Green update
- **WHEN** `ci` passes on a Dependabot pull request
- **THEN** it is merged without manual action

#### Scenario: Red update
- **WHEN** `ci` fails on a Dependabot pull request
- **THEN** it stays open

#### Scenario: Other authors
- **WHEN** someone other than Dependabot opens a pull request
- **THEN** auto-merge is not enabled for it

### Requirement: Collaborator pull requests
Only collaborators and Dependabot SHALL be able to open pull requests.

#### Scenario: Outside contributor
- **WHEN** someone without write access tries to open a pull request
- **THEN** GitHub does not allow it

### Requirement: Cooldown
Dependabot SHALL propose a version no earlier than 7 days after its release, except for security updates.

#### Scenario: Fresh release
- **WHEN** a version was released less than 7 days ago
- **THEN** no version update pull request proposes it

### Requirement: Platform-bound versions
Dependabot SHALL NOT propose updates that must follow a platform decision: the `obsidian` types (tied to `minAppVersion`) and major versions of `@types/node` (tied to the Node version).

#### Scenario: New Node types
- **WHEN** a new major of `@types/node` is released
- **THEN** no pull request proposes it
