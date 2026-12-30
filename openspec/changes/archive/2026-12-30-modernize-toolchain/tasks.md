## 1. Plugin code

- [x] 1.1 Reduce `src/main.ts` to an empty lifecycle and remove the sample code from `src/settings.ts`

## 2. Build

- [x] 2.1 Add `vite.config.ts`, update the `dev` and `build` scripts, remove esbuild

## 3. Lint

- [x] 3.1 Configure Oxlint with the Obsidian JS plugin and update the `lint` script
- [x] 3.2 Reduce the ESLint configuration to `manifest.json` and `LICENSE` and remove unused ESLint packages

## 4. Documentation and CI

- [x] 4.1 Update `AGENTS.md`, `CONTRIBUTING.md`, `README.md` and `openspec/config.yaml`
- [x] 4.2 Check `lint.yml` and `release.yml` against the new scripts

## 5. Verify

- [x] 5.1 Run `npm run build` and `npm run lint`, and check each spec scenario
- [x] 5.2 Confirm CI is green

## 6. Decisions

- [x] 6.1 Record the significant decisions actually made as ADRs, following `docs/ADRs/README.md`, if there are any
