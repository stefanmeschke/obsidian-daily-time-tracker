# 0006. Run everything through mise tasks

- Status: accepted
- Date: 2026-12-30
- Supersedes: none

## Context

Commands were split between npm scripts, mise and the CI workflow.

## Decision

`mise.toml` defines every command as a task; CI calls the same tasks. The only npm script left is `version`, which `npm version` requires. mise loads local settings from an untracked `.env`.

## Alternatives considered

- npm scripts wrapped by mise tasks: two entry points.

## Consequences

- Running tasks needs mise.
- Older ADRs and archived changes still name `npm run` commands.
