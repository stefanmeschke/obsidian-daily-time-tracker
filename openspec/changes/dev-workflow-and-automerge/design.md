# Design

## Context

CI (`lint.yml`) already builds, lints, tests in a real Obsidian and validates specs. The repository is private on a free plan, which has no branch protection or auto-merge. `stefanmeschke/arcavy` already auto-merges Dependabot PRs with the built-in token. See proposal.md.

## Goals / Non-Goals

**Goals:** one way to run things; a `ci` check strong enough to merge on.

**Non-Goals:** hot reload, testing on mobile or newer Obsidian, type-aware lint rules, a formatter.

## Decisions

- **Tasks live in `mise.toml`** and call the tools directly. Keeping npm scripts as wrappers would leave two entry points. npm stays the package manager; only the `version` lifecycle script remains, run through a `release:tag` task.
- **`.env` is loaded by mise** (`[env] _.file`). No dotenv dependency. A copy, not a symlink: the vault is in iCloud and syncs to mobile, where a link to the repository breaks.
- **Auto-merge as in arcavy:** `gh pr merge --auto --merge` with `GITHUB_TOKEN`, a required `ci` check, no required approvals, branch need not be up to date. A personal token or GitHub App adds upkeep for one benefit, CI on `main` after a bot merge.
- **Pull requests are restricted as in arcavy:** collaborators only, approval for outside contributors' workflows, merged branches deleted.
- **Release reuses `ci.yml`** through `workflow_call`, so the two cannot drift.
- **Lint self-test** runs the linters on known-bad input and expects failure. Snapshotting the enabled rules would break on every harmless rule update.

## Risks / Trade-offs

- [`gh pr merge --auto` merges at once if `main` requires nothing] → protect `main` before the auto-merge workflow lands there.
- [Bot merges do not run CI on `main`, and two green PRs can break together] → the next PR or release run catches it.
- [Release-only actions never run on a PR] → a bad bump shows at release time; the release is only a draft.
- [A major can change behavior no test covers] → accepted; every behavior scenario has a test.
- [Going public exposes history and commit emails] → scan found no keys; confirm before switching.

## Migration Plan

1. Make the repository public, then require `ci` on `main` and allow auto-merge.
2. Merge the change.
3. Let Dependabot rebase the open PRs. Rollback: disable auto-merge in the repository settings.
