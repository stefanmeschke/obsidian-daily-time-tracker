## Context

Releases attach `main.js`, `manifest.json` and `styles.css` from the repository root. Building must keep that contract.

## Goals / Non-Goals

**Goals:** Vite and Oxlint, a green `main`. **Non-Goals:** tests, features.

## Decisions

- Build with Vite because Vitest, the chosen test runner, is built on it. Keeping esbuild would mean a second tool configuration.
- Vite library mode, CommonJS, `outDir` at the root with `emptyOutDir: false`. Emptying the root would delete the repository.
- Keep `tsc -noEmit` for type checking, because Vite does not type check.
- Run `eslint-plugin-obsidianmd` through Oxlint JS plugins (alpha). Rules that need the TypeScript checker cannot run there and are dropped for now. A second ESLint pass for those rules was rejected to keep one linter.
- Pin Oxlint and `eslint-plugin-obsidianmd` to exact versions.

## Risks / Trade-offs

- Violations of the dropped rules may only surface in Obsidian's plugin review. List the dropped rules in `CONTRIBUTING.md`.
- The plugin may keep `eslint` as a peer dependency even though ESLint is not run.
- If the JS plugin does not load in Oxlint, stop and report instead of dropping the Obsidian rules.
