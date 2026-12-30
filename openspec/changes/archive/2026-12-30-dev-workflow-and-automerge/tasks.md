# Tasks

## 1. Mise tasks

- [x] 1.1 Define `build`, `dev`, `lint`, `test`, `test:unit`, `test:integration`, `spec:validate`, `release:tag` in `mise.toml` and remove the npm scripts except `version`; verify `mise tasks` lists them and each runs
- [x] 1.2 Update README, CONTRIBUTING, AGENTS.md and `openspec/config.yaml` to the mise tasks; verify `rg "npm (run|test)"` finds none outside archives and ADRs

## 2. Local release

- [x] 2.1 Add `.env.example`, ignore `.env`, load it in `mise.toml`; verify mise works with and without `.env`
- [x] 2.2 Add `release:local`; verify install, preserved `data.json` and the unset-path failure against a temporary vault
- [x] 2.3 Document setup, the task and enabling the plugin in CONTRIBUTING; verify by running it against the real vault after asking

## 3. CI

- [x] 3.1 Rename to `ci.yml`, "Continuous integration", job `ci`, run mise tasks, add read permissions, timeout and cancellation of superseded PR runs; verify the check passes on the PR
- [x] 3.2 Add `lint:selftest` and run it in CI, and fail lint on warnings; verify it fails when a rule is switched off
- [x] 3.3 Add `release:check` (versions and release files) and run it in CI; verify it fails on a mismatched version
- [x] 3.4 Make `release.yml` call `ci.yml` and compare tag and manifest version; verify with `actionlint` and the tag check run locally
- [x] 3.5 Pin `obsidian` to the 1.16 line; verify build and tests pass

## 4. Dependency updates

- [x] 4.1 Add cooldown and ignore rules to `dependabot.yml`; verify GitHub reports no config error
- [x] 4.2 Add `dependabot-automerge.yml` for Dependabot-authored PRs only; verify with `actionlint`

## 5. Repository settings (before the PR merges)

- [x] 5.1 After confirmation, make the repository public; verify with `gh repo view`
- [x] 5.2 Require `ci` on `main`, require PRs with 0 approvals, allow auto-merge, restrict PRs to collaborators, require approval for outside workflows, delete merged branches; verify with `gh api`
- [x] 5.3 Record the significant decisions as ADRs in `docs/ADRs/`

## Workflow follow-up

- After the merge, rebase the open Dependabot PRs and check that green ones merge and red ones stay open.
