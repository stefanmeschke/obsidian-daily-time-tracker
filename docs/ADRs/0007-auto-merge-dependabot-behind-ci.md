# 0007. Auto-merge Dependabot updates behind CI

- Status: accepted
- Date: 2026-12-30
- Supersedes: none

## Context

Dependency updates piled up. The repository became public to get branch protection and auto-merge.

## Decision

`main` requires a pull request with a passing `ci` check, without required approvals. Only collaborators open pull requests. A workflow enables auto-merge on Dependabot pull requests, majors included, with the built-in token. Dependabot waits 7 days and skips versions bound to the platform.

## Alternatives considered

- A personal access token or GitHub App: upkeep, only gains CI on `main` after bot merges.
- Manual merging of majors: the CI is meant to decide.

## Consequences

- CI is the only review of dependency updates; behavior without a test can break unnoticed.
- Bot merges run no CI on `main`.
- Renaming the `ci` job blocks every merge until branch protection is updated.
- Code, history and commit emails are public.
