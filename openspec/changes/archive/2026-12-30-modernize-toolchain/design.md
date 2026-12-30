## Context

Releases attach `main.js`, `manifest.json` and `styles.css` from the repository root. Building must keep that contract.

## Goals / Non-Goals

**Goals:** Vite and Oxlint, a green `main`. **Non-Goals:** tests, features.

## Decisions

- Build with Vite because Vitest, the chosen test runner, is built on it. Keeping esbuild would mean a second tool configuration.
- Vite library mode, CommonJS, `outDir` at the root with `emptyOutDir: false`. Emptying the root would delete the repository.
- Keep `tsc -noEmit` for type checking, because Vite does not type check.
- Run `eslint-plugin-obsidianmd` through Oxlint JS plugins (alpha). Rules that need the TypeScript checker cannot run there and are dropped for now. A second ESLint pass for those rules was rejected to keep one linter.
- Oxlint cannot parse `manifest.json` or `LICENSE`, so ESLint runs `validate-manifest` and `validate-license` on only these two files. Dropping the two rules or rewriting them as a script was rejected.
- Pin Oxlint and `eslint-plugin-obsidianmd` to exact versions.

## Risks / Trade-offs

- Violations of the dropped rules may only surface in Obsidian's plugin review. List the dropped rules in `CONTRIBUTING.md`.
- ESLint stays a dependency, for `manifest.json` and `LICENSE` only.
- If the JS plugin does not load in Oxlint, stop and report instead of dropping the Obsidian rules.
