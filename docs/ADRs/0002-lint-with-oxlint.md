# 0002. Lint the source with Oxlint

- Status: accepted
- Date: 2026-12-30
- Supersedes: none

## Context

Obsidian's review rules ship as an ESLint plugin, `eslint-plugin-obsidianmd`.

## Decision

Oxlint lints the source and loads the plugin as a JS plugin, both pinned to exact versions. ESLint only checks `manifest.json` and `LICENSE`, which Oxlint cannot parse.

## Alternatives considered

- Keep ESLint for everything.
- A second ESLint pass over the source for the type-checked rules: two linters for the same files.
- Drop `validate-manifest` and `validate-license`, or rewrite them as a script.

## Consequences

- Rules that need type information do not run. CONTRIBUTING.md lists them; they may only surface in Obsidian's plugin review.
- Oxlint JS plugins are alpha, so upgrades need checking.
- ESLint stays a dependency.
