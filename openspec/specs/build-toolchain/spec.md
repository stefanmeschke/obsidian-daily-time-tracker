# build-toolchain Specification

## Purpose

Define what building and linting the plugin must produce, independent of source changes.

## Requirements

### Requirement: Production build
`npm run build` SHALL type check the source and write a minified CommonJS `main.js` without a sourcemap to the repository root, keeping `manifest.json` and `styles.css` intact.

#### Scenario: Build
- **WHEN** a developer runs `npm run build` on a clean checkout with dependencies installed
- **THEN** `main.js` exists at the root and `obsidian`, `electron`, CodeMirror and Lezer modules are not bundled into it

#### Scenario: Type error
- **WHEN** the source contains a type error
- **THEN** the build fails

### Requirement: Watch build
`npm run dev` SHALL rebuild `main.js` with an inline sourcemap when a source file changes.

#### Scenario: Edit while watching
- **WHEN** a source file is saved while `npm run dev` runs
- **THEN** `main.js` is rebuilt

### Requirement: Lint
`npm run lint` SHALL check the source with Oxlint, including the Obsidian rules that need no type information, SHALL check `manifest.json` and `LICENSE` with the Obsidian rules for them, and SHALL exit non-zero on an error.

#### Scenario: Clean source
- **WHEN** `npm run lint` runs on the main branch
- **THEN** it succeeds

#### Scenario: Rule violation
- **WHEN** the source violates an enabled Obsidian rule
- **THEN** `npm run lint` fails

#### Scenario: Invalid manifest
- **WHEN** `manifest.json` misses a required field
- **THEN** `npm run lint` fails
