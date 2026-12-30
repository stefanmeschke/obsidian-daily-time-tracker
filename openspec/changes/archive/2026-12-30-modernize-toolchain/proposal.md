## Why

The plugin still uses the sample template's toolchain and code, and `npm run lint` fails on `main`. Vite shares its configuration with Vitest, which the next change adds.

## What Changes

- Build with Vite instead of esbuild.
- Lint with Oxlint instead of ESLint, loading `eslint-plugin-obsidianmd` as a JS plugin. ESLint only checks `manifest.json` and `LICENSE`.
- Remove the sample plugin code and its setting, leaving an empty plugin.
- Update `AGENTS.md`, `CONTRIBUTING.md`, `README.md`, `openspec/config.yaml` and the CI workflow.

Not part of this change: tests, and any plugin feature.

## Capabilities

### New Capabilities

- `build-toolchain`: build and lint the plugin.

### Modified Capabilities

None.

## Impact

`package.json`, `package-lock.json`, `vite.config.ts`, the Oxlint configuration, `tsconfig.json`, `src/`, and `.github/workflows/`. `esbuild.config.mjs` and `eslint.config.mts` are removed; `eslint.config.js` covers `manifest.json` and `LICENSE`, whose copyright holder changes.
