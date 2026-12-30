# build-toolchain Specification

## Purpose

Define what building and linting the plugin must produce, independent of source changes.

## Requirements

### Requirement: Production build
`mise run build` SHALL type check the source and write a minified CommonJS `main.js` without a sourcemap to the repository root, keeping `manifest.json` and `styles.css` intact.

#### Scenario: Build
- **WHEN** a developer runs `mise run build` on a clean checkout
- **THEN** `main.js` exists at the root and `obsidian`, `electron`, CodeMirror and Lezer modules are not bundled into it

#### Scenario: Type error
- **WHEN** the source contains a type error
- **THEN** the build fails

### Requirement: Watch build
`mise run dev` SHALL rebuild `main.js` with an inline sourcemap when a source file changes.

#### Scenario: Edit while watching
- **WHEN** a source file is saved while `mise run dev` runs
- **THEN** `main.js` is rebuilt

### Requirement: Lint
`mise run lint` SHALL check the source with Oxlint, including the Obsidian rules that need no type information, SHALL check `manifest.json` and `LICENSE` with the Obsidian rules for them, and SHALL exit non-zero on an error or warning.

#### Scenario: Clean source
- **WHEN** `mise run lint` runs on the main branch
- **THEN** it succeeds

#### Scenario: Rule violation
- **WHEN** the source violates an enabled Obsidian rule
- **THEN** `mise run lint` fails

#### Scenario: Invalid manifest
- **WHEN** `manifest.json` misses a required field
- **THEN** `mise run lint` fails

### Requirement: Single task runner
Every project command (build, watch, lint, test, spec validation, local release, version release) SHALL be a mise task, and CI SHALL run those same tasks.

#### Scenario: Discover tasks
- **WHEN** a developer runs `mise tasks`
- **THEN** all project commands are listed with a description

### Requirement: Lint self-test
CI SHALL fail when linting no longer reports a known violation in the source, the manifest or the license.

#### Scenario: A linter stops checking
- **WHEN** a linter or rule set update makes a known violation pass
- **THEN** CI fails
