# Proposal

## Why

Commands are split between npm, mise and CI, there is no way to try a build in a real vault, and Dependabot PRs pile up. Merging them automatically is only safe once CI catches what a major bump can break.

## What Changes

- **BREAKING** (contributors): mise tasks are the only way to run things. The npm scripts are removed, except the `version` hook that `npm version` needs.
- `mise run release:local` installs the built plugin into the vault named in an untracked `.env`, documented by `.env.example`.
- The workflow `Node.js build` becomes `Continuous integration` (`ci.yml`, job `ci`).
- The repository becomes public, `main` requires the `ci` check, and Dependabot PRs, majors included, auto-merge when it passes.
- CI gaps are closed: lint self-test, release packaging check, `obsidian` types pinned, `@types/node` majors ignored, Dependabot cooldown.
- The release workflow runs the full CI before it drafts a release.

## Capabilities

### New Capabilities

- `local-deployment`: installing a local build into the developer's own vault.
- `dependency-updates`: how dependency updates are proposed, held back and merged.
- `release`: what must hold before a release is drafted.

### Modified Capabilities

- `build-toolchain`: commands run as mise tasks; lint is checked to still report violations.
- `automated-testing`: the test command is a mise task; CI is the required check.

## Impact

`mise.toml`, `package.json`, `.github/`, `.gitignore`, `.env.example`, README, CONTRIBUTING, AGENTS.md, `openspec/config.yaml`, GitHub repository settings. No plugin source changes.
